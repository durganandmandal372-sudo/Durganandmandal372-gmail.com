import React, { useState } from 'react';
import {
  Check,
  Edit3,
  Landmark,
  Power,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { Driver, Language, VehicleType } from '../types';
import { maskAccountNumber, VEHICLE_CONFIGS } from '../data/seed';
import { getTranslation } from '../data/translations';

export interface DriverFormPayload {
  name: string;
  phone: string;
  email?: string;
  address?: string;
  licenseNumber?: string;
  vehicleType: VehicleType;
  vehicleNumber: string;
}

interface ManageDriversModalProps {
  language: Language;
  drivers: Driver[];
  activeDriverId: string;
  onAddDriver: (payload: DriverFormPayload) => void;
  onUpdateDriver: (id: string, updates: DriverFormPayload) => void;
  onToggleDriverOnline: (id: string) => void;
  onSelectActiveDriver: (id: string) => void;
  onDeleteDriver: (id: string) => void;
  onOpenBankModal: (driver: Driver) => void;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export function ManageDriversModal({
  language,
  drivers,
  activeDriverId,
  onAddDriver,
  onUpdateDriver,
  onToggleDriverOnline,
  onSelectActiveDriver,
  onDeleteDriver,
  onOpenBankModal,
  onClose,
  onNotify,
}: ManageDriversModalProps) {
  const t = getTranslation(language);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [vehicleType, setVehicleType] = useState<VehicleType>('auto');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [address, setAddress] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [formError, setFormError] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<DriverFormPayload>({
    name: '',
    phone: '',
    email: '',
    address: '',
    licenseNumber: '',
    vehicleType: 'auto',
    vehicleNumber: '',
  });

  const getVehicleLabel = (type: VehicleType) => {
    const cfg = VEHICLE_CONFIGS.find((v) => v.type === type);
    return cfg ? (language === 'hi' ? cfg.labelHi : cfg.labelEn) : type;
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const digits = phone.replace(/\D/g, '');
    const trimmedVehicleNo = vehicleNumber.trim().toUpperCase();

    if (!trimmedName) {
      setFormError(t.driverNameRequired);
      return;
    }
    if (digits.length !== 10) {
      setFormError(t.driverPhoneRequired);
      return;
    }
    if (!trimmedVehicleNo) {
      setFormError(t.driverVehicleNoRequired);
      return;
    }

    const formattedPhone = `${digits.slice(0, 5)} ${digits.slice(5)}`;
    onAddDriver({
      name: trimmedName,
      phone: formattedPhone,
      email: email.trim().toLowerCase() || undefined,
      address: address.trim() || undefined,
      licenseNumber: licenseNumber.trim().toUpperCase() || undefined,
      vehicleType,
      vehicleNumber: trimmedVehicleNo,
    });

    setName('');
    setPhone('');
    setEmail('');
    setVehicleNumber('');
    setAddress('');
    setLicenseNumber('');
    setVehicleType('auto');
    setFormError('');
  };

  const startEdit = (drv: Driver) => {
    setEditingId(drv.id);
    setEditForm({
      name: drv.name,
      phone: drv.phone,
      email: drv.email ?? '',
      address: drv.address ?? '',
      licenseNumber: drv.licenseNumber ?? '',
      vehicleType: drv.vehicleType,
      vehicleNumber: drv.vehicleNumber,
    });
  };

  const commitEdit = (id: string) => {
    const trimmedName = editForm.name.trim();
    const digits = editForm.phone.replace(/\D/g, '');
    const trimmedVehicleNo = editForm.vehicleNumber.trim().toUpperCase();
    if (!trimmedName) {
      onNotify(t.driverNameRequired);
      return;
    }
    if (digits.length < 10) {
      onNotify(t.driverPhoneRequired);
      return;
    }
    if (!trimmedVehicleNo) {
      onNotify(t.driverVehicleNoRequired);
      return;
    }
    const clean10 = digits.slice(-10);
    onUpdateDriver(id, {
      name: trimmedName,
      phone: `${clean10.slice(0, 5)} ${clean10.slice(5)}`,
      email: editForm.email?.trim().toLowerCase() || undefined,
      address: editForm.address?.trim() || undefined,
      licenseNumber: editForm.licenseNumber?.trim().toUpperCase() || undefined,
      vehicleType: editForm.vehicleType,
      vehicleNumber: trimmedVehicleNo,
    });
    setEditingId(null);
  };

  const handleDelete = (id: string) => {
    if (drivers.length <= 1) {
      onNotify(t.minDriversWarning);
      return;
    }
    onDeleteDriver(id);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B1F3A]/60 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.manageDriversTitle}
    >
      <div className="w-full sm:max-w-2xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 bg-[#0B1F3A] text-white flex items-start justify-between gap-3 shrink-0">
          <div>
            <h2 className="text-lg font-extrabold">{t.manageDriversTitle}</h2>
            <p className="mt-0.5 text-xs text-slate-300">{t.manageDriversSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-200 hover:bg-[#122D52] shrink-0"
            aria-label={t.closeModal}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Add New Driver Form */}
          <form
            onSubmit={handleAdd}
            className="rounded-2xl bg-[#F4F6FA] border border-slate-200 p-4 space-y-3.5"
          >
            <h3 className="text-sm font-extrabold text-[#0B1F3A] flex items-center gap-1.5">
              <UserPlus className="w-4 h-4" />
              {t.addNewDriverTitle}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#0B1F3A] mb-1">
                  {t.driverName} *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (formError) setFormError('');
                  }}
                  placeholder={language === 'hi' ? 'जैसे सुरेश यादव' : 'e.g. Suresh Yadav'}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-[#0B1F3A] focus:border-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0B1F3A] mb-1">
                  {t.phoneLabel} *
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={11}
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    if (formError) setFormError('');
                  }}
                  placeholder={t.phonePlaceholder}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm font-semibold text-[#0B1F3A] tabular-nums focus:border-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0B1F3A] mb-1">
                  {t.vehicleTypeLabel} *
                </label>
                <select
                  value={vehicleType}
                  onChange={(e) => setVehicleType(e.target.value as VehicleType)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-[#0B1F3A] focus:border-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                >
                  {VEHICLE_CONFIGS.map((v) => (
                    <option key={v.type} value={v.type}>
                      {language === 'hi' ? v.labelHi : v.labelEn}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0B1F3A] mb-1">
                  {t.vehicleNumber} *
                </label>
                <input
                  type="text"
                  value={vehicleNumber}
                  onChange={(e) => {
                    setVehicleNumber(e.target.value);
                    if (formError) setFormError('');
                  }}
                  placeholder={t.driverVehicleNoPlaceholder}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm font-semibold uppercase text-[#0B1F3A] focus:border-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t.driverAddressLabel}
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={t.driverAddressPlaceholder}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm text-[#0B1F3A] focus:border-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t.driverLicenseLabel}
                </label>
                <input
                  type="text"
                  value={licenseNumber}
                  onChange={(e) => setLicenseNumber(e.target.value)}
                  placeholder={t.driverLicensePlaceholder}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm uppercase text-[#0B1F3A] focus:border-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t.driverEmailLabel}
                </label>
                <input
                  type="email"
                  inputMode="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.emailPlaceholder}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm text-[#0B1F3A] focus:border-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                />
              </div>
            </div>

            {formError && <p className="text-xs font-semibold text-red-600">{formError}</p>}

            <button
              type="submit"
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#FACC15] hover:bg-[#EAB308] text-sm font-extrabold text-[#0B1F3A] transition-colors"
            >
              <UserPlus className="w-4 h-4" />
              {t.addDriverBtn}
            </button>
          </form>

          {/* All Drivers Directory */}
          <div className="space-y-2.5">
            <h3 className="text-sm font-extrabold text-[#0B1F3A] flex items-center justify-between">
              <span>
                {t.savedDriversTitle} ({drivers.length})
              </span>
              <span className="text-xs font-semibold text-[#15803D] tabular-nums">
                {drivers.filter((d) => d.isOnline).length} {t.onlineLabel}
              </span>
            </h3>

            <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 overflow-hidden bg-white">
              {drivers.map((drv) => {
                const isActive = drv.id === activeDriverId;
                const isEditing = editingId === drv.id;

                if (isEditing) {
                  return (
                    <div key={drv.id} className="p-4 space-y-2.5 bg-[#F8FAFC]">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          value={editForm.name}
                          onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))}
                          placeholder={t.driverName}
                          className="min-h-[40px] rounded-lg border border-[#0B1F3A] bg-white px-2.5 text-sm font-semibold text-[#0B1F3A]"
                        />
                        <input
                          type="tel"
                          value={editForm.phone}
                          onChange={(e) => setEditForm((p) => ({ ...p, phone: e.target.value }))}
                          placeholder={t.phoneLabel}
                          className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-sm text-[#0B1F3A]"
                        />
                        <select
                          value={editForm.vehicleType}
                          onChange={(e) =>
                            setEditForm((p) => ({
                              ...p,
                              vehicleType: e.target.value as VehicleType,
                            }))
                          }
                          className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-2 text-sm font-semibold text-[#0B1F3A]"
                        >
                          {VEHICLE_CONFIGS.map((v) => (
                            <option key={v.type} value={v.type}>
                              {language === 'hi' ? v.labelHi : v.labelEn}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={editForm.vehicleNumber}
                          onChange={(e) =>
                            setEditForm((p) => ({ ...p, vehicleNumber: e.target.value }))
                          }
                          placeholder={t.vehicleNumber}
                          className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-sm uppercase text-[#0B1F3A]"
                        />
                        <input
                          type="text"
                          value={editForm.address}
                          onChange={(e) => setEditForm((p) => ({ ...p, address: e.target.value }))}
                          placeholder={t.driverAddressLabel}
                          className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-[#0B1F3A]"
                        />
                        <input
                          type="text"
                          value={editForm.licenseNumber}
                          onChange={(e) =>
                            setEditForm((p) => ({ ...p, licenseNumber: e.target.value }))
                          }
                          placeholder={t.driverLicenseLabel}
                          className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs uppercase text-[#0B1F3A]"
                        />
                        <input
                          type="email"
                          inputMode="email"
                          value={editForm.email ?? ''}
                          onChange={(e) => setEditForm((p) => ({ ...p, email: e.target.value }))}
                          placeholder={t.driverEmailLabel}
                          className="sm:col-span-2 min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-[#0B1F3A]"
                        />
                      </div>
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700"
                        >
                          {t.cancel}
                        </button>
                        <button
                          type="button"
                          onClick={() => commitEdit(drv.id)}
                          className="min-h-[38px] inline-flex items-center gap-1 rounded-lg bg-[#16A34A] px-3 text-xs font-bold text-white"
                        >
                          <Check className="w-3.5 h-3.5" />
                          {t.saveStopBtn}
                        </button>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={drv.id}
                    className={`p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isActive ? 'bg-[#FEFCE8]/70' : 'bg-white'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <img
                        src={drv.avatarUrl}
                        alt={drv.name}
                        referrerPolicy="no-referrer"
                        className="h-11 w-11 rounded-lg object-cover bg-slate-200 shrink-0"
                      />
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-sm font-extrabold text-[#0B1F3A] flex flex-wrap items-center gap-2">
                          <span className="truncate">{drv.name}</span>
                          {isActive && (
                            <span className="rounded bg-[#0B1F3A] px-1.5 py-0.5 text-[10px] font-bold text-[#FACC15]">
                              {t.activeDriverTag}
                            </span>
                          )}
                          <span
                            className={`text-[11px] font-bold ${
                              drv.isOnline ? 'text-[#15803D]' : 'text-slate-400'
                            }`}
                          >
                            {drv.isOnline ? t.onlineLabel : t.offlineLabel}
                          </span>
                        </p>
                        <p className="font-mono text-xs font-bold text-slate-700 tabular-nums">
                          {drv.vehicleNumber} · {getVehicleLabel(drv.vehicleType)} · +91 {drv.phone}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {[
                            drv.address,
                            drv.licenseNumber ? `DL: ${drv.licenseNumber}` : null,
                            drv.email,
                          ]
                            .filter(Boolean)
                            .join(' · ') || `${drv.totalCompletedTrips} ${t.tripsDone} · ${drv.rating.toFixed(1)} ★`}
                        </p>
                        <p className="text-[11px] font-semibold flex items-center gap-1 pt-0.5">
                          <Landmark className="w-3 h-3 shrink-0" />
                          {drv.bankAccount ? (
                            <span className="text-[#15803D] font-mono tabular-nums truncate">
                              {drv.bankAccount.bankName} · {maskAccountNumber(drv.bankAccount.accountNumber)}
                            </span>
                          ) : (
                            <span className="text-amber-700">{t.bankMissingTag}</span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={() => onOpenBankModal(drv)}
                        className={`min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border transition-colors ${
                          drv.bankAccount
                            ? 'border-[#16A34A]/40 bg-[#F0FDF4] text-[#15803D] hover:bg-[#DCFCE7]'
                            : 'border-amber-400 bg-amber-50 text-amber-800 hover:bg-amber-100'
                        }`}
                        title={drv.bankAccount ? t.manageBankBtn : t.addBankBtn}
                        aria-label={drv.bankAccount ? t.manageBankBtn : t.addBankBtn}
                      >
                        <Landmark className="w-4 h-4" />
                      </button>
                      {!isActive && (
                        <button
                          type="button"
                          onClick={() => onSelectActiveDriver(drv.id)}
                          className="min-h-[36px] rounded-lg border border-[#0B1F3A] bg-white hover:bg-[#0B1F3A] hover:text-white px-2.5 text-xs font-bold text-[#0B1F3A] transition-colors"
                        >
                          {t.useDriverBtn}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onToggleDriverOnline(drv.id)}
                        className={`min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border transition-colors ${
                          drv.isOnline
                            ? 'border-[#16A34A] text-[#15803D] bg-[#F0FDF4]'
                            : 'border-slate-300 text-slate-500 bg-white'
                        }`}
                        title={drv.isOnline ? t.goOffline : t.goOnline}
                        aria-label={drv.isOnline ? t.goOffline : t.goOnline}
                      >
                        <Power className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(drv)}
                        className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-[#0B1F3A]"
                        aria-label={t.editStop}
                        title={t.editStop}
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(drv.id)}
                        className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600"
                        aria-label={t.deleteStop}
                        title={t.deleteStop}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[44px] rounded-xl bg-[#0B1F3A] hover:bg-[#122D52] text-sm font-bold text-white transition-colors"
          >
            {t.closeModal}
          </button>
        </div>
      </div>
    </div>
  );
}
