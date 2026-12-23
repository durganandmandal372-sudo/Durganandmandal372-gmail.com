import { useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APILoadingStatus,
  Map as GoogleMap,
  MapMouseEvent,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Bike,
  Car,
  LocateFixed,
  Loader2,
  MapPin,
  Navigation,
  Zap,
} from 'lucide-react';
import { Driver, Language, LocationNode, VehicleType } from '../types';
import { calculateDistanceKm, DEFAULT_MAP_CENTER, LOCATION_NODES } from '../data/seed';
import { getTranslation } from '../data/translations';
import { notifyIfGmpQuotaError } from '../utils/gmpQuota';

export interface RouteMetrics {
  distanceKm: number;
  durationMin: number;
  isLive: boolean;
}

interface LocalMapProps {
  language: Language;
  locations?: LocationNode[];
  pickupId: string | null;
  dropId: string | null;
  drivers: Driver[];
  selectedVehicle?: VehicleType;
  pickMode?: 'pickup' | 'drop' | null;
  addPinMode?: boolean;
  draftPin?: { lat: number; lng: number } | null;
  onSelectNode?: (nodeId: string) => void;
  onMapCanvasClick?: (lat: number, lng: number) => void;
  onRouteMetrics?: (metrics: RouteMetrics | null) => void;
  onNotify?: (msg: string) => void;
  showRoute?: boolean;
  compact?: boolean;
}

function VehicleMarkerIcon({ type }: { type: VehicleType }) {
  if (type === 'bike') return <Bike className="w-3.5 h-3.5" />;
  if (type === 'e-rickshaw') return <Zap className="w-3.5 h-3.5" />;
  if (type === 'cab') return <Car className="w-3.5 h-3.5" />;
  return <Navigation className="w-3.5 h-3.5 rotate-45" />;
}

interface RouteOverlayProps {
  origin: { lat: number; lng: number } | null;
  destination: { lat: number; lng: number } | null;
  onRouteMetrics?: (metrics: RouteMetrics | null) => void;
  onRouteStatus?: (loading: boolean, liveMetrics: RouteMetrics | null) => void;
}

type ComputeRoutesPromise = ReturnType<
  typeof google.maps.routes.Route.computeRoutes
>;

/**
 * Renders a driving route polyline via the modern Routes library (Route.computeRoutes)
 * loaded with useMapsLibrary('routes'). Uses primitive effect deps, in-flight sharing,
 * and latched error keys so identical failing inputs never auto-retry.
 */
function RouteOverlay({
  origin,
  destination,
  onRouteMetrics,
  onRouteStatus,
}: RouteOverlayProps) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');

  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{
    key: string;
    promise: ComputeRoutesPromise;
  } | null>(null);
  const originRef = useRef(origin);
  const destRef = useRef(destination);
  const onMetricsRef = useRef(onRouteMetrics);
  const onStatusRef = useRef(onRouteStatus);

  useEffect(() => {
    originRef.current = origin;
    destRef.current = destination;
    onMetricsRef.current = onRouteMetrics;
    onStatusRef.current = onRouteStatus;
  });

  const originKey = origin ? `${origin.lat.toFixed(6)},${origin.lng.toFixed(6)}` : '';
  const destKey = destination
    ? `${destination.lat.toFixed(6)},${destination.lng.toFixed(6)}`
    : '';

  useEffect(() => {
    if (!originKey || !destKey || originKey === destKey) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;
      inFlightRef.current = null;
      onMetricsRef.current?.(null);
      onStatusRef.current?.(false, null);
      return;
    }

    if (!routesLib || !map) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      onStatusRef.current?.(false, null);
      return;
    }

    const requestKey = `${originKey}->${destKey}:DRIVING`;
    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      return;
    }

    let cancelled = false;
    let activePromise: ComputeRoutesPromise;

    if (inFlightRef.current?.key === requestKey) {
      activePromise = inFlightRef.current.promise;
    } else {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;

      const curOrigin = originRef.current;
      const curDest = destRef.current;
      if (!curOrigin || !curDest) return;

      const request: google.maps.routes.ComputeRoutesRequest = {
        origin: { lat: curOrigin.lat, lng: curOrigin.lng },
        destination: { lat: curDest.lat, lng: curDest.lng },
        travelMode: 'DRIVING',
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
      };

      activePromise = routesLib.Route.computeRoutes(request);
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    onStatusRef.current?.(true, null);

    activePromise
      .then((response) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;

        const primaryRoute = response?.routes?.[0];
        if (!primaryRoute) {
          onStatusRef.current?.(false, null);
          onMetricsRef.current?.(null);
          return;
        }

        // High-contrast navy base + yellow overlay route styling
        const basePolylines = primaryRoute.createPolylines();
        basePolylines.forEach((polyline) => {
          polyline.setOptions({
            strokeColor: '#0B1F3A',
            strokeWeight: 7,
            strokeOpacity: 0.9,
            zIndex: 10,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = basePolylines;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, 56);
        }

        const distanceKm = Math.max(
          0.5,
          Math.round(((primaryRoute.distanceMeters ?? 0) / 1000) * 10) / 10
        );
        const durationMin = Math.max(
          1,
          Math.round((primaryRoute.durationMillis ?? 0) / 60000)
        );
        const metrics: RouteMetrics = { distanceKm, durationMin, isLive: true };
        onStatusRef.current?.(false, metrics);
        onMetricsRef.current?.(metrics);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        // Keep key latched so identical failing inputs never auto-retry
        lastFetchedKeyRef.current = requestKey;
        notifyIfGmpQuotaError(err);
        onStatusRef.current?.(false, null);
        onMetricsRef.current?.(null);

        // Draw subtle dashed straight fallback line between pickup and drop
        const curOrigin = originRef.current;
        const curDest = destRef.current;
        if (curOrigin && curDest && typeof google !== 'undefined') {
          const fallbackLine = new google.maps.Polyline({
            path: [curOrigin, curDest],
            geodesic: true,
            strokeColor: '#0B1F3A',
            strokeOpacity: 0,
            icons: [
              {
                icon: {
                  path: 'M 0,-1 0,1',
                  strokeOpacity: 0.75,
                  strokeColor: '#0B1F3A',
                  scale: 3,
                },
                offset: '0',
                repeat: '12px',
              },
            ],
            zIndex: 5,
          });
          fallbackLine.setMap(map);
          polylinesRef.current = [fallbackLine];
        }
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, originKey, destKey]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
}

function MapViewportController({
  targetPan,
  onPanned,
}: {
  targetPan: { lat: number; lng: number } | null;
  onPanned: () => void;
}) {
  const map = useMap();

  useEffect(() => {
    if (!map || !targetPan) return;
    map.panTo(targetPan);
    map.setZoom(15);
    onPanned();
  }, [map, targetPan, onPanned]);

  return null;
}

export function LocalMap(props: LocalMapProps) {
  const { language, compact = false, addPinMode = false } = props;
  const t = getTranslation(language);
  const hasApiKey = Boolean(import.meta.env.VITE_GOOGLE_MAPS_API_KEY);

  if (!hasApiKey) {
    return (
      <div
        className={`relative w-full overflow-hidden rounded-2xl border bg-[#EEF2F6] flex flex-col items-center justify-center p-6 text-center ${
          addPinMode ? 'border-[#EAB308] ring-2 ring-[#FACC15]' : 'border-slate-200'
        } ${
          compact
            ? 'h-[260px] sm:h-[300px]'
            : 'h-[360px] sm:h-[420px] lg:h-full lg:min-h-[520px]'
        }`}
      >
        <MapPin className="w-9 h-9 text-[#0B1F3A] mb-2" />
        <p className="text-sm font-bold text-[#0B1F3A] max-w-sm">{t.mapUnavailable}</p>
      </div>
    );
  }

  return <LocalMapWithProvider {...props} />;
}

function LocalMapWithProvider({
  language,
  locations = LOCATION_NODES,
  pickupId,
  dropId,
  drivers,
  selectedVehicle,
  pickMode = null,
  addPinMode = false,
  draftPin = null,
  onSelectNode,
  onMapCanvasClick,
  onRouteMetrics,
  onNotify,
  showRoute = true,
  compact = false,
}: LocalMapProps) {
  const t = getTranslation(language);
  const apiStatus = useApiLoadingStatus();

  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [panTarget, setPanTarget] = useState<{ lat: number; lng: number } | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [liveRoute, setLiveRoute] = useState<RouteMetrics | null>(null);

  const pickupNode = locations.find((n) => n.id === pickupId) ?? null;
  const dropNode = locations.find((n) => n.id === dropId) ?? null;
  const onlineDrivers = drivers.filter((d) => d.isOnline);

  const fallbackDistanceKm =
    pickupNode && dropNode && pickupNode.id !== dropNode.id
      ? calculateDistanceKm(pickupNode, dropNode)
      : null;

  const displayDistance = liveRoute?.distanceKm ?? fallbackDistanceKm;
  const hasRoute =
    Boolean(showRoute && pickupNode && dropNode && pickupNode.id !== dropNode.id);

  const hasApiKey = true;

  const handleNodeClick = (node: LocationNode) => {
    if (addPinMode) return;
    onSelectNode?.(node.id);
  };

  const handleMapClick = (event: MapMouseEvent) => {
    if (!addPinMode || !onMapCanvasClick || !event.detail.latLng) return;
    const { lat, lng } = event.detail.latLng;
    onMapCanvasClick(lat, lng);
  };

  // Explicit user-triggered geolocation (no automatic background tracking)
  const handleLocateUser = () => {
    if (!navigator.geolocation) {
      onNotify?.(t.locationDenied);
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setUserLocation(coords);
        setPanTarget(coords);
        setLocating(false);
        onNotify?.(t.locationFound);
      },
      () => {
        setLocating(false);
        onNotify?.(t.locationDenied);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const mapFailed =
    !hasApiKey ||
    apiStatus === APILoadingStatus.FAILED ||
    apiStatus === APILoadingStatus.AUTH_FAILURE;

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border bg-[#E6ECF3] ${
        addPinMode ? 'border-[#EAB308] ring-2 ring-[#FACC15]' : 'border-slate-200'
      } ${
        compact
          ? 'h-[260px] sm:h-[300px]'
          : 'h-[360px] sm:h-[420px] lg:h-full lg:min-h-[520px]'
      }`}
    >
      {/* Active mode prompt banner */}
      {(pickMode || addPinMode) && (
        <div className="absolute top-3 left-3 right-14 z-20 flex items-center justify-center pointer-events-none">
          <div
            className={`rounded-lg px-3.5 py-2 text-xs font-bold shadow-md ${
              addPinMode
                ? 'bg-[#FACC15] text-[#0B1F3A] border border-[#0B1F3A]'
                : 'bg-[#0B1F3A] text-white'
            }`}
          >
            {addPinMode
              ? t.tapMapToPlaceHint
              : pickMode === 'pickup'
              ? t.pickingPickup
              : t.pickingDrop}
          </div>
        </div>
      )}

      {/* Top-right route distance / ETA summary chip */}
      {hasRoute && displayDistance !== null && !addPinMode && !pickMode && (
        <div className="absolute top-3 right-3 z-20 pointer-events-none rounded-lg bg-[#0B1F3A]/95 text-white border border-[#FACC15] px-3 py-1.5 shadow-md flex items-center gap-2 text-xs font-bold">
          {routeLoading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#FACC15]" />
              <span>{t.calculatingRoute}</span>
            </>
          ) : (
            <>
              <span className="font-mono tabular-nums text-[#FACC15]">
                {displayDistance.toFixed(1)} km
              </span>
              {liveRoute?.durationMin && (
                <>
                  <span className="text-slate-400">·</span>
                  <span className="tabular-nums">{liveRoute.durationMin} min</span>
                </>
              )}
            </>
          )}
        </div>
      )}

      {/* Explicit user-consent "My Location" button */}
      {!mapFailed && (
        <button
          type="button"
          onClick={handleLocateUser}
          disabled={locating}
          className="absolute bottom-14 right-3 z-20 min-h-[40px] min-w-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 px-3 text-xs font-bold text-[#0B1F3A] shadow-md transition-colors disabled:opacity-70"
          title={t.myLocation}
          aria-label={t.myLocation}
        >
          {locating ? (
            <Loader2 className="w-4 h-4 animate-spin text-[#0B1F3A]" />
          ) : (
            <LocateFixed className="w-4 h-4 text-[#0B1F3A]" />
          )}
          <span className="hidden sm:inline">{t.myLocation}</span>
        </button>
      )}

      {/* Subtle legend at bottom-left */}
      <div className="absolute bottom-3 left-3 z-10 flex flex-wrap items-center gap-3 rounded-lg bg-white/95 px-3 py-1.5 text-[11px] font-medium text-slate-700 border border-slate-200 shadow-sm pointer-events-none">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#0B1F3A] ring-2 ring-[#FACC15]" />
          {language === 'hi' ? 'पिकअप' : 'Pickup'}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#16A34A] ring-2 ring-white" />
          {language === 'hi' ? 'ड्रॉप' : 'Drop'}
        </span>
        <span className="hidden sm:inline-flex items-center gap-1.5 text-slate-600 tabular-nums">
          <span className="inline-block h-2 w-2 rounded-sm bg-[#FACC15] border border-[#0B1F3A]" />
          {onlineDrivers.length} {t.nearbyDriversCount}
        </span>
      </div>

      {mapFailed ? (
        <div className="h-full w-full flex flex-col items-center justify-center p-6 text-center bg-[#EEF2F6]">
          <MapPin className="w-9 h-9 text-[#0B1F3A] mb-2" />
          <p className="text-sm font-bold text-[#0B1F3A] max-w-sm">{t.mapUnavailable}</p>
        </div>
      ) : (
        <div className={`h-full w-full ${addPinMode ? 'cursor-crosshair' : ''}`}>
          <GoogleMap
            mapId="DEMO_MAP_ID"
            defaultCenter={pickupNode ? { lat: pickupNode.lat, lng: pickupNode.lng } : DEFAULT_MAP_CENTER}
            defaultZoom={13}
            gestureHandling="greedy"
            disableDefaultUI={false}
            streetViewControl={false}
            mapTypeControl={false}
            fullscreenControl={false}
            zoomControl
            clickableIcons={false}
            onClick={handleMapClick}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            style={{ width: '100%', height: '100%' }}
          >
            <MapViewportController
              targetPan={panTarget}
              onPanned={() => setPanTarget(null)}
            />

            {hasRoute && (
              <RouteOverlay
                origin={pickupNode ? { lat: pickupNode.lat, lng: pickupNode.lng } : null}
                destination={dropNode ? { lat: dropNode.lat, lng: dropNode.lng } : null}
                onRouteMetrics={onRouteMetrics}
                onRouteStatus={(loading, metrics) => {
                  setRouteLoading(loading);
                  setLiveRoute(metrics);
                }}
              />
            )}

            {/* User live geolocation dot (only after user grants permission) */}
            {userLocation && (
              <AdvancedMarker position={userLocation} zIndex={50}>
                <div className="relative flex h-5 w-5 items-center justify-center">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-blue-500 opacity-50" />
                  <span className="relative inline-flex h-3.5 w-3.5 rounded-full bg-blue-600 border-2 border-white shadow" />
                </div>
              </AdvancedMarker>
            )}

            {/* Stop / Adda Markers */}
            {locations.map((node) => {
              const isPickup = node.id === pickupId;
              const isDrop = node.id === dropId;
              const label = language === 'hi' ? node.nameHi : node.nameEn;

              return (
                <AdvancedMarker
                  key={node.id}
                  position={{ lat: node.lat, lng: node.lng }}
                  onClick={() => handleNodeClick(node)}
                  title={label}
                  zIndex={isPickup || isDrop ? 40 : node.isCustom ? 25 : 20}
                >
                  <div className="flex flex-col items-center -translate-y-1/2 select-none group">
                    <div
                      className={`mb-1 max-w-[140px] truncate rounded-md px-2 py-0.5 text-[11px] font-bold shadow-sm border transition-transform group-hover:scale-105 ${
                        isPickup
                          ? 'bg-[#0B1F3A] text-white border-[#FACC15]'
                          : isDrop
                          ? 'bg-[#15803D] text-white border-white'
                          : node.isCustom
                          ? 'bg-[#FEF9C3] text-[#0B1F3A] border-[#EAB308]'
                          : 'bg-white/95 text-[#0F172A] border-slate-300'
                      }`}
                    >
                      {label}
                    </div>
                    <div
                      className={`flex items-center justify-center rounded-full shadow-md transition-transform group-hover:scale-110 ${
                        isPickup
                          ? 'h-5 w-5 bg-[#0B1F3A] border-[3px] border-[#FACC15]'
                          : isDrop
                          ? 'h-5 w-5 bg-[#16A34A] border-[3px] border-white'
                          : 'h-3.5 w-3.5 bg-white border-[2.5px] border-[#0B1F3A]'
                      }`}
                    >
                      {isPickup && <span className="h-1.5 w-1.5 rounded-full bg-[#FACC15]" />}
                      {isDrop && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                    </div>
                  </div>
                </AdvancedMarker>
              );
            })}

            {/* Draft custom pin marker when user drops a pin on the map */}
            {draftPin && (
              <AdvancedMarker position={draftPin} zIndex={60}>
                <div className="flex flex-col items-center">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FACC15] border-[3px] border-[#0B1F3A] shadow-lg">
                    <MapPin className="w-4 h-4 text-[#0B1F3A]" />
                  </div>
                </div>
              </AdvancedMarker>
            )}

            {/* Nearby online drivers markers */}
            {onlineDrivers.map((drv) => {
              const isHighlighted = selectedVehicle === drv.vehicleType;
              return (
                <AdvancedMarker
                  key={drv.id}
                  position={{ lat: drv.lat, lng: drv.lng }}
                  title={`${drv.name} (${drv.vehicleNumber})`}
                  zIndex={isHighlighted ? 35 : 15}
                >
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-lg border-2 shadow-md transition-transform ${
                      isHighlighted
                        ? 'bg-[#FACC15] text-[#0B1F3A] border-[#0B1F3A] scale-110'
                        : 'bg-[#0B1F3A] text-white border-white'
                    }`}
                  >
                    <VehicleMarkerIcon type={drv.vehicleType} />
                  </div>
                </AdvancedMarker>
              );
            })}
          </GoogleMap>
        </div>
      )}

      {/* Non-blocking subtle spinner while Maps JS loads */}
      {!mapFailed && apiStatus === APILoadingStatus.LOADING && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#EEF2F6]/80 pointer-events-none">
          <div className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-[#0B1F3A] shadow border border-slate-200">
            <Loader2 className="w-4 h-4 animate-spin text-[#0B1F3A]" />
            <span>{t.mapLoading}</span>
          </div>
        </div>
      )}
    </div>
  );
}
