import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { Language, UserRole } from '../types';
import { getTranslation } from '../data/translations';
import { VEHICLE_ASSETS } from '../data/seed';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthScreenProps {
  language: Language;
  onToggleLanguage: (lang: Language) => void;
  onCompleteLogin: (payload: {
    name: string;
    phone: string;
    email?: string;
    role: UserRole;
  }) => void;
  isInstallable: boolean;
  isInstalled: boolean;
  onTriggerInstall: () => void;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AuthScreen({
  language,
  onToggleLanguage,
  onCompleteLogin,
  isInstallable,
  isInstalled,
  onTriggerInstall,
}: AuthScreenProps) {
  const t = getTranslation(language);
  const [step, setStep] = useState<'credentials' | 'otp' | 'role'>('credentials');
  const [loginMode, setLoginMode] = useState<'mobile' | 'gmail'>('mobile');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [generatedOtp, setGeneratedOtp] = useState('4826');
  const [otpInput, setOtpInput] = useState('');
  const [error, setError] = useState('');

  const handleSendOtp = (e: React.FormEvent) => {
    e.preventDefault();
    const digits = phone.replace(/\D/g, '');
    const trimmedEmail = email.trim().toLowerCase();

    if (loginMode === 'mobile') {
      if (digits.length !== 10) {
        setError(t.phoneError);
        return;
      }
      if (trimmedEmail && !EMAIL_REGEX.test(trimmedEmail)) {
        setError(t.emailError);
        return;
      }
    } else {
      if (!EMAIL_REGEX.test(trimmedEmail)) {
        setError(t.emailError);
        return;
      }
      if (digits && digits.length !== 10) {
        setError(t.phoneError);
        return;
      }
    }

    const newOtp = String(Math.floor(1000 + Math.random() * 9000));
    setGeneratedOtp(newOtp);
    setOtpInput(newOtp);
    setError('');
    setStep('otp');
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (otpInput.trim() !== generatedOtp) {
      setError(t.otpError);
      return;
    }
    setError('');
    setStep('role');
  };

  const handleRolePick = (role: UserRole) => {
    const cleanDigits = phone.replace(/\D/g, '');
    const formattedPhone =
      cleanDigits.length === 10
        ? `${cleanDigits.slice(0, 5)} ${cleanDigits.slice(5)}`
        : '';
    const trimmedEmail = email.trim().toLowerCase();

    onCompleteLogin({
      name:
        name.trim() ||
        (trimmedEmail ? trimmedEmail.split('@')[0] : role === 'driver' ? 'Ramesh Yadav' : 'Amit Sharma'),
      phone: formattedPhone,
      email: trimmedEmail || undefined,
      role,
    });
  };

  const otpDestinationLabel =
    loginMode === 'gmail' ? email.trim().toLowerCase() : `+91 ${phone}`;

  return (
    <div className="min-h-screen bg-[#F4F6FA] flex flex-col">
      {/* Top minimal header */}
      <header className="w-full bg-[#0B1F3A] text-white border-b border-[#1D4173]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 h-16">
          <button
            type="button"
            onClick={isInstalled ? undefined : onTriggerInstall}
            className={`flex items-center gap-2.5 whitespace-nowrap shrink-0 ${
              isInstalled ? 'cursor-default' : 'hover:opacity-90'
            }`}
            title={
              !isInstalled
                ? language === 'hi'
                  ? 'ऐप इंस्टॉल करने के लिए टैप करें'
                  : 'Tap to install app'
                : undefined
            }
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#FACC15] text-[#0B1F3A] font-extrabold text-lg">
              A
            </span>
            <span className="text-xl font-extrabold tracking-tight">{t.brand}</span>
          </button>

          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton
              language={language}
              isInstallable={isInstallable}
              isInstalled={isInstalled}
              onTriggerInstall={onTriggerInstall}
              variant="dark"
            />
            <div
              className="flex items-center rounded-lg bg-[#122D52] p-1 border border-[#1D4173]"
              role="group"
              aria-label="Language switch"
            >
              <button
                type="button"
                onClick={() => onToggleLanguage('en')}
                className={`min-h-[34px] rounded-md px-3 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  language === 'en'
                    ? 'bg-[#FACC15] text-[#0B1F3A]'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => onToggleLanguage('hi')}
                className={`min-h-[34px] rounded-md px-3 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  language === 'hi'
                    ? 'bg-[#FACC15] text-[#0B1F3A]'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                हिंदी
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main split content */}
      <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 py-8 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left: Strong visual & trust context */}
        <section className="lg:col-span-6 flex flex-col justify-between rounded-2xl bg-[#0B1F3A] text-white p-6 sm:p-8 lg:p-10">
          <div>
            <p className="text-sm font-semibold text-[#FACC15] mb-3">
              {language === 'hi'
                ? 'दरभंगा जिला · लोकल राइड और हिसाब-किताब'
                : 'Darbhanga District · Local rides & ledger'}
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-[2.6rem] font-extrabold leading-tight tracking-tight [text-wrap:balance]">
              {language === 'hi'
                ? 'दरभंगा के हर प्रखंड और गाँव की आसान सवारी।'
                : 'Local rides across all 18 blocks of Darbhanga.'}
            </h1>
            <p className="mt-4 text-base text-slate-300 leading-relaxed max-w-lg">
              {language === 'hi'
                ? 'बाइक, ई-रिक्शा, ऑटो और कैब — एक ही आसान ऐप से रोज़ के यात्रियों को स्थानीय गाड़ी मालिकों से जोड़ें।'
                : 'Connect daily commuters directly with local Bike, E-Rickshaw, Auto, and Cab owners with transparent fares and an effortless digital trip ledger.'}
            </p>
          </div>

          {/* Vehicle showcase strip */}
          <div className="mt-8 grid grid-cols-4 gap-3">
            {[
              { img: VEHICLE_ASSETS.bike, label: language === 'hi' ? 'बाइक' : 'Bike' },
              { img: VEHICLE_ASSETS['e-rickshaw'], label: language === 'hi' ? 'ई-रिक्शा' : 'E-Rickshaw' },
              { img: VEHICLE_ASSETS.auto, label: language === 'hi' ? 'ऑटो' : 'Auto' },
              { img: VEHICLE_ASSETS.cab, label: language === 'hi' ? 'कैब' : 'Cab' },
            ].map((item) => (
              <div key={item.label} className="rounded-xl bg-white p-2 text-center">
                <img
                  src={item.img}
                  alt={item.label}
                  referrerPolicy="no-referrer"
                  className="aspect-square w-full object-contain"
                />
                <p className="mt-1 text-xs font-bold text-[#0B1F3A] truncate">{item.label}</p>
              </div>
            ))}
          </div>

          {/* Instant 1-tap demo entry */}
          <div className="mt-8 pt-6 border-t border-[#1D4173] flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() =>
                onCompleteLogin({
                  name: 'Amit Sharma',
                  phone: '98765 43210',
                  email: 'amit.sharma@gmail.com',
                  role: 'passenger',
                })
              }
              className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#FACC15] hover:bg-[#EAB308] px-4 py-2.5 text-sm font-bold text-[#0B1F3A] transition-colors whitespace-nowrap"
            >
              <MapPin className="w-4 h-4" />
              {t.quickDemoPassenger}
            </button>
            <button
              type="button"
              onClick={() =>
                onCompleteLogin({
                  name: 'Ramesh Yadav',
                  phone: '98112 34011',
                  email: 'ramesh.yadav@gmail.com',
                  role: 'driver',
                })
              }
              className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#16A34A] hover:bg-[#15803D] px-4 py-2.5 text-sm font-bold text-white transition-colors whitespace-nowrap"
            >
              <BookOpenCheck className="w-4 h-4" />
              {t.quickDemoDriver}
            </button>
          </div>
        </section>

        {/* Right: Mobile Number + Gmail + OTP + Role card */}
        <section className="lg:col-span-6 flex items-center">
          <div className="w-full rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 lg:p-10 shadow-sm">
            {step === 'credentials' && (
              <form onSubmit={handleSendOtp} className="space-y-4">
                <div>
                  <h2 className="text-2xl font-extrabold text-[#0B1F3A]">{t.loginTitle}</h2>
                  <p className="mt-1.5 text-sm text-slate-600">{t.loginSubtitle}</p>
                </div>

                {/* Login Mode Toggle: Mobile Number / Gmail */}
                <div
                  className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1"
                  role="tablist"
                  aria-label="Login method"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={loginMode === 'mobile'}
                    onClick={() => {
                      setLoginMode('mobile');
                      setError('');
                    }}
                    className={`min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg text-sm font-bold transition-colors ${
                      loginMode === 'mobile'
                        ? 'bg-[#0B1F3A] text-white shadow-sm'
                        : 'text-slate-700 hover:text-[#0B1F3A]'
                    }`}
                  >
                    <Phone className="w-4 h-4" />
                    <span>{t.loginTabMobile}</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={loginMode === 'gmail'}
                    onClick={() => {
                      setLoginMode('gmail');
                      setError('');
                    }}
                    className={`min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg text-sm font-bold transition-colors ${
                      loginMode === 'gmail'
                        ? 'bg-[#0B1F3A] text-white shadow-sm'
                        : 'text-slate-700 hover:text-[#0B1F3A]'
                    }`}
                  >
                    <Mail className="w-4 h-4" />
                    <span>{t.loginTabGmail}</span>
                  </button>
                </div>

                <div>
                  <label
                    htmlFor="login-name"
                    className="block text-sm font-semibold text-slate-800 mb-1.5"
                  >
                    {t.nameLabel}
                  </label>
                  <input
                    id="login-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t.namePlaceholder}
                    className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-4 text-base text-[#0F172A] placeholder:text-slate-400 focus:border-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                  />
                </div>

                {loginMode === 'mobile' ? (
                  <>
                    <div>
                      <label
                        htmlFor="login-phone"
                        className="block text-sm font-semibold text-slate-800 mb-1.5"
                      >
                        {t.phoneLabel}
                      </label>
                      <div className="flex items-stretch">
                        <span className="inline-flex items-center gap-1.5 rounded-l-xl border border-r-0 border-slate-300 bg-slate-100 px-3.5 text-sm font-bold text-[#0B1F3A] font-mono tabular-nums">
                          <Phone className="w-4 h-4" />
                          +91
                        </span>
                        <input
                          id="login-phone"
                          type="tel"
                          inputMode="numeric"
                          maxLength={11}
                          value={phone}
                          onChange={(e) => {
                            setPhone(e.target.value);
                            if (error) setError('');
                          }}
                          placeholder={t.phonePlaceholder}
                          className="flex-1 min-h-[48px] rounded-r-xl border border-slate-300 bg-white px-4 text-base font-mono font-semibold text-[#0F172A] placeholder:text-slate-400 tabular-nums focus:border-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="login-email-opt"
                        className="block text-xs font-semibold text-slate-600 mb-1"
                      >
                        {t.emailOptionalLabel}
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="login-email-opt"
                          type="email"
                          inputMode="email"
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            if (error) setError('');
                          }}
                          placeholder={t.emailPlaceholder}
                          className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <label
                        htmlFor="login-email"
                        className="block text-sm font-semibold text-slate-800 mb-1.5"
                      >
                        {t.emailLabel}
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="login-email"
                          type="email"
                          inputMode="email"
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            if (error) setError('');
                          }}
                          placeholder={t.emailPlaceholder}
                          className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-base font-medium text-[#0F172A] placeholder:text-slate-400 focus:border-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="login-phone-opt"
                        className="block text-xs font-semibold text-slate-600 mb-1"
                      >
                        {t.phoneOptionalLabel}
                      </label>
                      <div className="flex items-stretch">
                        <span className="inline-flex items-center gap-1.5 rounded-l-xl border border-r-0 border-slate-300 bg-slate-100 px-3.5 text-sm font-bold text-[#0B1F3A] font-mono tabular-nums">
                          <Phone className="w-4 h-4" />
                          +91
                        </span>
                        <input
                          id="login-phone-opt"
                          type="tel"
                          inputMode="numeric"
                          maxLength={11}
                          value={phone}
                          onChange={(e) => {
                            setPhone(e.target.value);
                            if (error) setError('');
                          }}
                          placeholder={t.phonePlaceholder}
                          className="flex-1 min-h-[46px] rounded-r-xl border border-slate-300 bg-white px-4 text-sm font-mono font-semibold text-[#0F172A] placeholder:text-slate-400 tabular-nums focus:border-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                        />
                      </div>
                    </div>
                  </>
                )}

                {error && <p className="text-sm font-medium text-red-600">{error}</p>}

                <button
                  type="submit"
                  className="w-full min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B1F3A] hover:bg-[#122D52] px-6 text-base font-bold text-white transition-colors"
                >
                  {t.sendOtp}
                  <ArrowRight className="w-5 h-5" />
                </button>
              </form>
            )}

            {step === 'otp' && (
              <form onSubmit={handleVerifyOtp} className="space-y-5">
                <div>
                  <h2 className="text-2xl font-extrabold text-[#0B1F3A]">{t.otpLabel}</h2>
                  <p className="mt-1.5 text-sm text-slate-600 break-all">
                    {otpDestinationLabel} ·{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setStep('credentials');
                        setError('');
                      }}
                      className="font-semibold text-[#0B1F3A] underline underline-offset-2"
                    >
                      {t.changePhone}
                    </button>
                  </p>
                </div>

                <div className="rounded-xl bg-[#FEF9C3] border border-[#FACC15] px-4 py-3 flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#0B1F3A]">
                    <ShieldCheck className="w-4 h-4" />
                    {t.mockOtpNote}
                  </span>
                  <span className="font-mono text-2xl font-bold tracking-[0.2em] text-[#0B1F3A] tabular-nums">
                    {generatedOtp}
                  </span>
                </div>

                <div>
                  <label htmlFor="otp-code" className="sr-only">
                    {t.otpLabel}
                  </label>
                  <input
                    id="otp-code"
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={otpInput}
                    onChange={(e) => {
                      setOtpInput(e.target.value.replace(/\D/g, ''));
                      if (error) setError('');
                    }}
                    className="w-full min-h-[60px] rounded-xl border-2 border-[#0B1F3A] bg-white px-4 text-center font-mono text-3xl font-bold tracking-[0.45em] text-[#0B1F3A] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                  />
                  {error && <p className="mt-2 text-sm font-medium text-red-600">{error}</p>}
                </div>

                <button
                  type="submit"
                  className="w-full min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#FACC15] hover:bg-[#EAB308] px-6 text-base font-extrabold text-[#0B1F3A] transition-colors"
                >
                  <CheckCircle2 className="w-5 h-5" />
                  {t.verifyLogin}
                </button>
              </form>
            )}

            {step === 'role' && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-2xl font-extrabold text-[#0B1F3A]">{t.chooseRoleTitle}</h2>
                  <p className="mt-1.5 text-sm text-slate-600">{t.chooseRoleSubtitle}</p>
                </div>

                <div className="grid grid-cols-1 gap-4">
                  <button
                    type="button"
                    onClick={() => handleRolePick('passenger')}
                    className="group w-full text-left rounded-2xl border-2 border-slate-200 hover:border-[#0B1F3A] bg-white hover:bg-[#F8FAFC] p-5 transition-colors flex items-start gap-4 min-h-[96px]"
                  >
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#FACC15] text-[#0B1F3A]">
                      <MapPin className="w-6 h-6" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-lg font-extrabold text-[#0B1F3A]">{t.rolePassengerTitle}</p>
                      <p className="mt-1 text-sm text-slate-600">{t.rolePassengerDesc}</p>
                    </div>
                    <ArrowRight className="w-5 h-5 text-slate-400 group-hover:text-[#0B1F3A] shrink-0 mt-1" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleRolePick('driver')}
                    className="group w-full text-left rounded-2xl border-2 border-slate-200 hover:border-[#16A34A] bg-white hover:bg-[#F0FDF4] p-5 transition-colors flex items-start gap-4 min-h-[96px]"
                  >
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#16A34A] text-white">
                      <BookOpenCheck className="w-6 h-6" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-lg font-extrabold text-[#0B1F3A]">{t.roleDriverTitle}</p>
                      <p className="mt-1 text-sm text-slate-600">{t.roleDriverDesc}</p>
                    </div>
                    <ArrowRight className="w-5 h-5 text-slate-400 group-hover:text-[#16A34A] shrink-0 mt-1" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
