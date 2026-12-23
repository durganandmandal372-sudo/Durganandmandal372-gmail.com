import { Download, Share2, Smartphone, X } from 'lucide-react';
import { Language } from '../types';

interface InstallGuideModalProps {
  language: Language;
  isIOS: boolean;
  isInstallable: boolean;
  onInstall: () => void;
  onClose: () => void;
}

export function InstallGuideModal({
  language,
  isIOS,
  isInstallable,
  onInstall,
  onClose,
}: InstallGuideModalProps) {
  const isHi = language === 'hi';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F3A]/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isHi ? 'ऐप इंस्टॉल करें' : 'Install ApnaSafar'}
    >
      <div className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 p-6 shadow-xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/pwa-192x192.png"
              alt="ApnaSafar"
              className="h-12 w-12 rounded-xl shrink-0"
            />
            <div>
              <h2 className="text-lg font-extrabold text-[#0B1F3A]">
                {isHi ? 'ApnaSafar इंस्टॉल करें' : 'Install ApnaSafar'}
              </h2>
              <p className="text-xs text-slate-600">
                {isHi ? 'होम स्क्रीन पर सीधा ऐप खोलें' : 'Launch directly from your phone home screen'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-[#0B1F3A]"
            aria-label={isHi ? 'बंद करें' : 'Close'}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isInstallable ? (
          <div className="space-y-3">
            <p className="text-sm text-slate-700 leading-relaxed">
              {isHi
                ? 'नीचे बटन दबाएँ — ऐप सीधे आपके फ़ोन में इंस्टॉल हो जाएगा।'
                : 'Tap below to install ApnaSafar straight onto your device home screen.'}
            </p>
            <button
              type="button"
              onClick={async () => {
                await onInstall();
                onClose();
              }}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#FACC15] hover:bg-[#EAB308] text-sm font-extrabold text-[#0B1F3A] transition-colors"
            >
              <Download className="w-4 h-4" />
              {isHi ? 'अभी इंस्टॉल करें' : 'Install Now'}
            </button>
          </div>
        ) : isIOS ? (
          <div className="space-y-3 text-sm text-slate-700">
            <div className="rounded-xl bg-[#F4F6FA] border border-slate-200 p-3.5 space-y-2">
              <p className="flex items-start gap-2">
                <Share2 className="w-4 h-4 mt-0.5 text-[#0B1F3A] shrink-0" />
                <span>
                  {isHi
                    ? '1. Safari के नीचे Share बटन पर टैप करें।'
                    : '1. Tap the Share button in Safari toolbar.'}
                </span>
              </p>
              <p className="flex items-start gap-2">
                <Smartphone className="w-4 h-4 mt-0.5 text-[#0B1F3A] shrink-0" />
                <span>
                  {isHi
                    ? '2. नीचे स्क्रॉल करके "Add to Home Screen" चुनें।'
                    : '2. Scroll down and tap "Add to Home Screen".'}
                </span>
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-3 text-sm text-slate-700">
            <div className="rounded-xl bg-[#F4F6FA] border border-slate-200 p-3.5 space-y-2">
              <p>
                {isHi
                  ? '1. फ़ोन के Chrome में ऊपर दाईं ओर (⋮) मेन्यू पर टैप करें।'
                  : '1. Open this app in Chrome on your phone and tap the top-right menu (⋮).'}
              </p>
              <p>
                {isHi
                  ? '2. "Install app" या "Add to Home screen" पर टैप करें।'
                  : '2. Tap "Install app" or "Add to Home screen".'}
              </p>
              <p className="text-xs text-slate-500 pt-1">
                {isHi
                  ? 'नोट: अगर आप AI Studio preview के अंदर हैं, तो पहले Shared Link को सीधे Chrome / Safari में खोलें।'
                  : 'Tip: If viewing inside an embedded preview, open the app link directly in Chrome or Safari first.'}
              </p>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-bold text-[#0B1F3A] transition-colors"
        >
          {isHi ? 'ठीक है' : 'Got it'}
        </button>
      </div>
    </div>
  );
}

interface PWAInstallButtonProps {
  language: Language;
  isInstallable: boolean;
  isInstalled: boolean;
  onTriggerInstall: () => void;
  variant?: 'bar' | 'dark';
}

export function PWAInstallButton({
  language,
  isInstallable,
  isInstalled,
  onTriggerInstall,
  variant = 'bar',
}: PWAInstallButtonProps) {
  if (isInstalled) return null;

  const label = language === 'hi' ? 'ऐप इंस्टॉल करें' : 'Install App';

  if (variant === 'dark') {
    return (
      <button
        type="button"
        onClick={onTriggerInstall}
        className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg bg-[#122D52] hover:bg-[#1D4173] border border-[#1D4173] px-3 text-xs font-bold text-[#FACC15] transition-colors whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5" />
        <span>{label}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onTriggerInstall}
      className={`inline-flex items-center gap-1 font-bold whitespace-nowrap transition-colors ${
        isInstallable ? 'text-[#15803D] hover:underline' : 'text-[#0B1F3A] hover:underline'
      }`}
    >
      <Download className="w-3.5 h-3.5" />
      <span>{label}</span>
    </button>
  );
}
