import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Landmark,
  Trash2,
  X,
} from 'lucide-react';
import { BankAccount, Driver, Language } from '../types';
import { getTranslation } from '../data/translations';

interface BankAccountModalProps {
  language: Language;
  mode?: 'driver' | 'owner';
  ownerLabel?: string;
  driver?: Driver;
  existingAccount?: BankAccount;
  pendingAmount: number;
  onSave: (targetId: string, bankAccount: BankAccount) => void;
  onRemove: (targetId: string) => void;
  onClose: () => void;
}

const POPULAR_BANKS = [
  'State Bank of India',
  'Punjab National Bank',
  'Bank of Baroda',
  'HDFC Bank',
  'Union Bank of India',
  'Indian Bank',
  'Central Bank of India',
];

const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;

export function BankAccountModal({
  language,
  mode = 'driver',
  ownerLabel,
  driver,
  existingAccount,
  pendingAmount,
  onSave,
  onRemove,
  onClose,
}: BankAccountModalProps) {
  const t = getTranslation(language);
  const isOwner = mode === 'owner';
  const existing = existingAccount ?? driver?.bankAccount;
  const targetId = isOwner ? 'app-owner' : driver?.id ?? 'unknown';

  const [accountHolderName, setAccountHolderName] = useState(
    existing?.accountHolderName ?? (isOwner ? '' : driver?.name ?? '')
  );
  const [bankName, setBankName] = useState(existing?.bankName ?? '');
  const [accountNumber, setAccountNumber] = useState(existing?.accountNumber ?? '');
  const [confirmAccountNumber, setConfirmAccountNumber] = useState(existing?.accountNumber ?? '');
  const [ifscCode, setIfscCode] = useState(existing?.ifscCode ?? '');
  const [upiId, setUpiId] = useState(existing?.upiId ?? '');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const holder = accountHolderName.trim();
    const bank = bankName.trim();
    const accDigits = accountNumber.replace(/\D/g, '');
    const confirmDigits = confirmAccountNumber.replace(/\D/g, '');
    const ifsc = ifscCode.trim().toUpperCase().replace(/\s/g, '');
    const upi = upiId.trim();

    if (!holder) {
      setError(t.bankHolderRequired);
      return;
    }
    if (!bank) {
      setError(t.bankNameRequired);
      return;
    }
    if (accDigits.length < 9 || accDigits.length > 18) {
      setError(t.bankAccRequired);
      return;
    }
    if (accDigits !== confirmDigits) {
      setError(t.bankAccMismatch);
      return;
    }
    if (!IFSC_REGEX.test(ifsc)) {
      setError(t.bankIfscInvalid);
      return;
    }

    onSave(targetId, {
      accountHolderName: holder,
      bankName: bank,
      accountNumber: accDigits,
      ifscCode: ifsc,
      upiId: upi || undefined,
    });
    onClose();
  };

  const modalTitle = isOwner ? t.ownerBankModalTitle : t.bankModalTitle;
  const modalSubtitle = isOwner
    ? ownerLabel ?? t.ownerBankModalSubtitle
    : `${driver?.name ?? ''} · ${driver?.vehicleNumber ?? ''}`;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-[#0B1F3A]/60 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={modalTitle}
    >
      <div className="w-full sm:max-w-lg max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-[#0B1F3A] text-white flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-[#FACC15] text-[#0B1F3A] flex items-center justify-center shrink-0">
              <Landmark className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-extrabold truncate">{modalTitle}</h2>
              <p className="text-xs text-slate-300 mt-0.5 truncate">{modalSubtitle}</p>
            </div>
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

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Payout Split Preview Box */}
          <div className="rounded-xl bg-[#F4F6FA] border border-slate-200 p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-[#0B1F3A]">
              <span>{t.payoutPreviewTitle}</span>
              <span className="text-slate-600">{t.payoutExampleFare}</span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-white border border-slate-200 py-2 px-1">
                <p className="text-[10px] font-semibold text-slate-500">100%</p>
                <p className="font-mono text-sm font-extrabold text-[#0B1F3A] tabular-nums">₹100</p>
              </div>
              <div
                className={`rounded-lg py-2 px-1 border ${
                  isOwner
                    ? 'bg-amber-100 border-amber-400 ring-1 ring-amber-400'
                    : 'bg-amber-50 border-amber-200'
                }`}
              >
                <p className="text-[10px] font-semibold text-amber-900">
                  {isOwner ? 'Owner (20%)' : t.colCommission}
                </p>
                <p className="font-mono text-sm font-extrabold text-amber-900 tabular-nums">
                  {isOwner ? '+₹20' : '-₹20'}
                </p>
              </div>
              <div
                className={`rounded-lg py-2 px-1 border ${
                  !isOwner
                    ? 'bg-[#DCFCE7] border-[#4ADE80] ring-1 ring-[#4ADE80]'
                    : 'bg-[#F0FDF4] border-[#BBF7D0]'
                }`}
              >
                <p className="text-[10px] font-semibold text-[#15803D]">{t.colBankPayout}</p>
                <p className="font-mono text-sm font-extrabold text-[#15803D] tabular-nums">₹80</p>
              </div>
            </div>
            {pendingAmount > 0 && (
              <p className="text-xs font-semibold text-[#15803D] flex items-center gap-1.5 pt-0.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                {language === 'hi'
                  ? `सेव करते ही ₹${pendingAmount} बाकी ${isOwner ? '20% कमीशन' : 'पेमेंट'} इस खाते में दर्ज हो जाएगा।`
                  : `Saving will settle ₹${pendingAmount} pending ${isOwner ? '20% commission' : 'payout'} to this bank.`}
              </p>
            )}
          </div>

          {/* Fields */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-[#0B1F3A] mb-1">
                {t.bankAccountHolderLabel} *
              </label>
              <input
                type="text"
                value={accountHolderName}
                onChange={(e) => {
                  setAccountHolderName(e.target.value);
                  if (error) setError('');
                }}
                placeholder={t.bankAccountHolderPlaceholder}
                className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-[#0B1F3A] focus:border-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0B1F3A] mb-1">
                {t.bankNameLabel} *
              </label>
              <input
                type="text"
                value={bankName}
                onChange={(e) => {
                  setBankName(e.target.value);
                  if (error) setError('');
                }}
                placeholder={t.bankNamePlaceholder}
                className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-[#0B1F3A] focus:border-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {POPULAR_BANKS.map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => {
                      setBankName(name);
                      if (error) setError('');
                    }}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                      bankName === name
                        ? 'border-[#0B1F3A] bg-[#0B1F3A] text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-[#0B1F3A]'
                    }`}
                  >
                    {name.replace('Bank of ', 'Bank of ').replace('State Bank of India', 'SBI').replace('Punjab National Bank', 'PNB').replace('Union Bank of India', 'Union Bank').replace('Central Bank of India', 'Central Bank')}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0B1F3A] mb-1">
                {t.accountNumberLabel} *
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={18}
                value={accountNumber}
                onChange={(e) => {
                  setAccountNumber(e.target.value.replace(/\D/g, ''));
                  if (error) setError('');
                }}
                placeholder={t.accountNumberPlaceholder}
                className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm font-bold text-[#0B1F3A] tracking-wider tabular-nums focus:border-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0B1F3A] mb-1">
                {t.confirmAccountNumberLabel} *
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={18}
                value={confirmAccountNumber}
                onChange={(e) => {
                  setConfirmAccountNumber(e.target.value.replace(/\D/g, ''));
                  if (error) setError('');
                }}
                placeholder={t.confirmAccountNumberPlaceholder}
                className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm font-bold text-[#0B1F3A] tracking-wider tabular-nums focus:border-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#0B1F3A] mb-1">
                  {t.ifscLabel} *
                </label>
                <input
                  type="text"
                  maxLength={11}
                  value={ifscCode}
                  onChange={(e) => {
                    setIfscCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''));
                    if (error) setError('');
                  }}
                  placeholder={t.ifscPlaceholder}
                  className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm font-bold uppercase text-[#0B1F3A] tracking-wider focus:border-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t.bankUpiOptionalLabel}
                </label>
                <input
                  type="text"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder={t.bankUpiPlaceholder}
                  className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-[#0B1F3A] focus:border-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                />
              </div>
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2.5 flex items-center gap-2 text-xs font-semibold text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <p className="text-[11px] text-slate-500 leading-relaxed">{t.bankDemoNote}</p>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            {existing && (
              <button
                type="button"
                onClick={() => {
                  onRemove(targetId);
                  onClose();
                }}
                className="min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 px-4 text-sm font-bold text-red-700 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                {t.bankRemoveBtn}
              </button>
            )}
            <button
              type="submit"
              className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-sm font-extrabold text-white transition-colors"
            >
              <CheckCircle2 className="w-4 h-4" />
              {t.bankSaveBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
