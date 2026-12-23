export interface BroadcastEventPayload {
  type: 'RIDE_BROADCAST' | 'RIDE_ACCEPTED' | 'RIDE_DECLINED';
  rideId: string;
  title: string;
  body: string;
  notifiedCount?: number;
  driverName?: string;
  timestamp: number;
}

const CHANNEL_NAME = 'apnasafar_live_dispatch';

export function playRideAlertSound(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(660, now);
    osc1.frequency.setValueAtTime(880, now + 0.14);
    gain1.gain.setValueAtTime(0.001, now);
    gain1.gain.exponentialRampToValueAtTime(0.18, now + 0.03);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.44);

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 600);
  } catch {
    // Ignore autoplay or audio context errors
  }
}

export function canUseNotifications(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!canUseNotifications()) return 'unsupported';
  return Notification.permission;
}

export async function requestRideNotificationPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (!canUseNotifications()) return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function showBrowserRideNotification(title: string, body: string): void {
  if (!canUseNotifications() || Notification.permission !== 'granted') return;
  try {
    new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      tag: 'apnasafar-ride-alert',
    });
  } catch {
    // Ignore notification display errors (e.g., restricted iframe)
  }
}

export function publishDispatchEvent(payload: BroadcastEventPayload): void {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
  try {
    const channel = new BroadcastChannel(CHANNEL_NAME);
    channel.postMessage(payload);
    channel.close();
  } catch {
    // Ignore BroadcastChannel errors
  }
}

export function subscribeDispatchEvents(
  handler: (payload: BroadcastEventPayload) => void
): () => void {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') {
    return () => {};
  }
  try {
    const channel = new BroadcastChannel(CHANNEL_NAME);
    channel.onmessage = (event: MessageEvent<BroadcastEventPayload>) => {
      if (event.data && event.data.type) {
        handler(event.data);
      }
    };
    return () => {
      channel.close();
    };
  } catch {
    return () => {};
  }
}
