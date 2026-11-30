import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  User,
} from 'lucide-react';
import type { LanguageCode, WorkerProfile } from '../types/ledger';
import { TRANSLATIONS } from '../i18n/translations';
import { DEMO_ENTITY_TRANSLATIONS } from '../i18n/demoEntities';
import { GlobeLanguageMenu } from './GlobeLanguageMenu';

export interface AuthCompletionPayload {
  mode: 'google' | 'signin' | 'register';
  displayName: string;
  primaryTrade: string;
  phone?: string;
  email?: string;
  homeLocation?: string;
  useDemoData: boolean;
  authProvider: WorkerProfile['auth_provider'];
}

interface AuthViewProps {
  language: LanguageCode;
  hasExistingLedger: boolean;
  onLanguageChange: (lang: LanguageCode) => void;
  onComplete: (payload: AuthCompletionPayload) => void;
}

export const AuthView: React.FC<AuthViewProps> = ({
  language,
  hasExistingLedger,
  onLanguageChange,
  onComplete,
}) => {
  const t = TRANSLATIONS[language];
  const demoLoc = DEMO_ENTITY_TRANSLATIONS[language];

  const [tab, setTab] = useState<'signin' | 'register'>('signin');
  const [contactInput, setContactInput] = useState('+91 98450 11223');
  const [pinInput, setPinInput] = useState('2026');
  const [fullName, setFullName] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [homeLocation, setHomeLocation] = useState('');
  const [selectedTradeIndex, setSelectedTradeIndex] = useState(0);
  const [privacyAccepted, setPrivacyAccepted] = useState(true);
  const [useDemoData, setUseDemoData] = useState(true);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedTrade = t.profile.trades[selectedTradeIndex] || t.profile.trades[0];

  const finishWithSmoothTransition = (payload: AuthCompletionPayload) => {
    setIsExiting(true);
    window.setTimeout(() => {
      onComplete(payload);
    }, 450);
  };

  const handleGoogleContinue = () => {
    if (isGoogleLoading || isExiting) return;
    setErrorMsg(null);
    setIsGoogleLoading(true);

    // Simulated Google OAuth handshake with instant demo account initialization
    window.setTimeout(() => {
      setIsGoogleLoading(false);
      finishWithSmoothTransition({
        mode: 'google',
        displayName: demoLoc.workerName,
        primaryTrade: demoLoc.workerTrade,
        phone: '+91 98450 11223',
        email: 'ramesh.worker@gmail.com',
        homeLocation: demoLoc.homeLocation,
        useDemoData: true,
        authProvider: 'google',
      });
    }, 520);
  };

  const handleSignInSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isExiting) return;
    setErrorMsg(null);

    const cleanedContact = contactInput.trim();
    if (!cleanedContact) {
      setErrorMsg(t.auth.validationContact);
      return;
    }

    const isEmail = cleanedContact.includes('@');
    finishWithSmoothTransition({
      mode: 'signin',
      displayName: demoLoc.workerName,
      primaryTrade: demoLoc.workerTrade,
      phone: isEmail ? '+91 98450 11223' : cleanedContact,
      email: isEmail ? cleanedContact : 'ramesh.worker@sakshi.app',
      homeLocation: demoLoc.homeLocation,
      useDemoData: hasExistingLedger ? false : useDemoData,
      authProvider: 'phone_email',
    });
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isExiting) return;
    setErrorMsg(null);

    if (!fullName.trim()) {
      setErrorMsg(t.auth.validationName);
      return;
    }
    if (!privacyAccepted) {
      setErrorMsg(t.auth.validationPrivacy);
      return;
    }

    finishWithSmoothTransition({
      mode: 'register',
      displayName: fullName.trim(),
      primaryTrade: selectedTrade,
      phone: phoneInput.trim() || '+91 98450 11223',
      homeLocation: homeLocation.trim() || demoLoc.homeLocation,
      useDemoData,
      authProvider: 'phone_email',
    });
  };

  return (
    <div
      className={`editorial-canvas relative min-h-screen w-full overflow-hidden flex flex-col justify-between p-4 sm:p-6 md:p-8 ${
        isExiting ? 'animate-auth-exit' : 'animate-page-enter'
      }`}
    >
      {/* Architectural Diagonal Deep Burgundy Accent Band */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-[22%] top-[24%] h-[280px] md:h-[360px] w-[155%] -rotate-12 bg-[#590907]/72 shadow-2xl" />
        <div className="absolute -right-[12%] bottom-[8%] h-[170px] w-[88%] -rotate-12 bg-[#E8D2B5]/24" />
        <div className="watermark-stroke absolute -top-8 left-4 text-[110px] sm:text-[170px] md:text-[230px] uppercase">
          SAKSHI
        </div>
        <div className="watermark-stroke absolute bottom-2 right-4 text-[96px] sm:text-[150px] md:text-[200px] uppercase">
          LEDGER
        </div>
      </div>

      {/* Compact Top Bar: Brand + Sleek Globe Language Menu */}
      <header className="relative z-20 mx-auto w-full max-w-5xl flex items-center justify-between gap-3">
        <div className="glass-panel-elevated inline-flex items-center gap-2.5 rounded-full pl-2 pr-4 py-1.5">
          <img
            src="/assets/aistudio/square_0e26ddec.webp"
            alt="SAKSHI"
            className="h-8 w-8 rounded-full object-cover border border-[#590907]/25 shadow-sm shrink-0"
          />
          <span className="font-display text-xl font-bold uppercase tracking-tight text-[var(--ink-accent)] leading-none">
            SAKSHI
          </span>
          <span className="hidden sm:inline text-xs font-medium text-[var(--ink-secondary)]">
            {t.appSubtitle}
          </span>
        </div>

        <GlobeLanguageMenu
          language={language}
          onChange={onLanguageChange}
          ariaLabel={t.header.selectLanguage}
        />
      </header>

      {/* Main Frosted Glass Auth Card */}
      <main className="relative z-10 mx-auto my-6 w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Left Editorial Hero Copy */}
        <section className="lg:col-span-5 space-y-5 px-1">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#590907]/30 bg-[#E8D2B5]/55 backdrop-blur-md px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#590907]">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>{t.auth.kicker}</span>
          </div>

          <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase tracking-tight text-[#1C1917] dark:text-[#E8D2B5] leading-[0.98]">
            {t.auth.title}
          </h1>

          <p className="text-sm sm:text-base leading-relaxed text-[#1C1917]/85 dark:text-[#E8D2B5]/85 font-medium max-w-md">
            {t.auth.subtitle}
          </p>

          {/* Privacy Guarantee Frosted Strip */}
          <div className="glass-panel rounded-[18px] p-4 flex items-start gap-3">
            <Lock className="h-5 w-5 text-[#590907] dark:text-[#E8D2B5] shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-accent)]">
                {t.auth.privacyTitle}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                {t.auth.privacyBody}
              </p>
            </div>
          </div>
        </section>

        {/* Right Frosted-Glass Login / Registration Card */}
        <section className="lg:col-span-7 glass-panel-elevated rounded-[24px] p-5 sm:p-7 md:p-8 shadow-2xl">
          {/* Primary Google OAuth Button */}
          <button
            type="button"
            disabled={isGoogleLoading || isExiting}
            onClick={handleGoogleContinue}
            className="w-full min-h-[50px] flex items-center justify-center gap-3 rounded-full border border-[#590907]/25 bg-white/85 hover:bg-white text-[#1C1917] px-5 py-3 text-sm font-bold shadow-[0_8px_24px_rgba(89,9,7,0.12)] transition cursor-pointer disabled:opacity-65"
          >
            {isGoogleLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-[#590907]" />
                <span>{t.auth.googleConnecting}</span>
              </>
            ) : (
              <>
                <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                  />
                  <path
                    fill="#34A853"
                    d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                  />
                </svg>
                <span>{t.auth.continueGoogle}</span>
              </>
            )}
          </button>

          {/* Divider */}
          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-[var(--divider-color)]" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-secondary)]">
              {t.auth.orDivider}
            </span>
            <div className="h-px flex-1 bg-[var(--divider-color)]" />
          </div>

          {/* Auth Mode Tabs: Sign In / New Worker Registration */}
          <div className="grid grid-cols-2 gap-1.5 rounded-full bg-black/10 dark:bg-white/10 p-1">
            <button
              type="button"
              onClick={() => {
                setTab('signin');
                setErrorMsg(null);
              }}
              className={`min-h-[40px] rounded-full px-3 py-2 text-xs sm:text-sm font-bold transition cursor-pointer ${
                tab === 'signin'
                  ? 'bg-[#590907] text-[#E8D2B5] shadow-sm'
                  : 'text-[var(--ink-primary)] hover:bg-white/35 dark:hover:bg-white/10'
              }`}
            >
              {t.auth.signInTab}
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setErrorMsg(null);
              }}
              className={`min-h-[40px] rounded-full px-3 py-2 text-xs sm:text-sm font-bold transition cursor-pointer ${
                tab === 'register'
                  ? 'bg-[#590907] text-[#E8D2B5] shadow-sm'
                  : 'text-[var(--ink-primary)] hover:bg-white/35 dark:hover:bg-white/10'
              }`}
            >
              {t.auth.registerTab}
            </button>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mt-4 rounded-[12px] border border-[#991B1B]/40 bg-[#991B1B]/12 px-3.5 py-2.5 text-xs font-semibold text-[var(--status-crimson)]"
            >
              {errorMsg}
            </div>
          )}

          {tab === 'signin' ? (
            <form onSubmit={handleSignInSubmit} className="mt-5 space-y-4">
              {hasExistingLedger && (
                <div className="flex items-center gap-2 rounded-[12px] border border-[#3B5926]/30 bg-[#3B5926]/10 px-3.5 py-2.5 text-xs font-medium text-[var(--status-olive)]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{t.auth.returningUserNote}</span>
                </div>
              )}

              <div>
                <label className="micro-label text-[var(--ink-secondary)] block mb-1.5">
                  {t.auth.phoneOrEmailLabel}
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ink-secondary)]" />
                  <input
                    type="text"
                    value={contactInput}
                    onChange={(e) => setContactInput(e.target.value)}
                    placeholder={t.auth.phoneOrEmailPlaceholder}
                    className="w-full min-h-[46px] rounded-[14px] border border-[#590907]/25 bg-white/60 dark:bg-black/25 dark:border-[#E8D2B5]/25 pl-10 pr-4 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/60 focus:border-[#590907] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="micro-label text-[var(--ink-secondary)] block mb-1.5">
                  {t.auth.passwordLabel}
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ink-secondary)]" />
                  <input
                    type="password"
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value)}
                    placeholder={t.auth.passwordPlaceholder}
                    className="w-full min-h-[46px] rounded-[14px] border border-[#590907]/25 bg-white/60 dark:bg-black/25 dark:border-[#E8D2B5]/25 pl-10 pr-4 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/60 focus:border-[#590907] focus:outline-none"
                  />
                </div>
              </div>

              {!hasExistingLedger && (
                <label className="flex items-start gap-2.5 rounded-[14px] border border-[var(--divider-color)] bg-white/35 dark:bg-white/5 p-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useDemoData}
                    onChange={(e) => setUseDemoData(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#590907] cursor-pointer shrink-0"
                  />
                  <span className="text-xs leading-snug text-[var(--ink-primary)]">
                    <span className="font-bold block">{t.auth.startWithDemoToggle}</span>
                    <span className="text-[var(--ink-secondary)]">{t.auth.demoToggleHint}</span>
                  </span>
                </label>
              )}

              <button
                type="submit"
                disabled={isExiting}
                className="w-full min-h-[50px] flex items-center justify-center gap-2 rounded-full bg-[#590907] px-6 py-3 text-sm font-bold text-[#E8D2B5] shadow-[0_12px_28px_rgba(89,9,7,0.3)] hover:bg-[#3D0605] transition cursor-pointer"
              >
                <span>{t.auth.signInButton}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegisterSubmit} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="micro-label text-[var(--ink-secondary)] block mb-1.5">
                    {t.auth.fullNameLabel}
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ink-secondary)]" />
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder={t.auth.fullNamePlaceholder}
                      className="w-full min-h-[44px] rounded-[14px] border border-[#590907]/25 bg-white/60 dark:bg-black/25 dark:border-[#E8D2B5]/25 pl-10 pr-3.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/60 focus:border-[#590907] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="micro-label text-[var(--ink-secondary)] block mb-1.5">
                    {t.auth.phoneLabel}
                  </label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ink-secondary)]" />
                    <input
                      type="tel"
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value)}
                      placeholder={t.auth.phonePlaceholder}
                      className="w-full min-h-[44px] rounded-[14px] border border-[#590907]/25 bg-white/60 dark:bg-black/25 dark:border-[#E8D2B5]/25 pl-10 pr-3.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/60 focus:border-[#590907] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="micro-label text-[var(--ink-secondary)] block mb-1.5">
                  {t.auth.homeLocationLabel}
                </label>
                <div className="relative">
                  <MapPin className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ink-secondary)]" />
                  <input
                    type="text"
                    value={homeLocation}
                    onChange={(e) => setHomeLocation(e.target.value)}
                    placeholder={t.auth.homeLocationPlaceholder}
                    className="w-full min-h-[44px] rounded-[14px] border border-[#590907]/25 bg-white/60 dark:bg-black/25 dark:border-[#E8D2B5]/25 pl-10 pr-3.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/60 focus:border-[#590907] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="micro-label text-[var(--ink-secondary)] block mb-1.5">
                  {t.auth.tradeLabel}
                </label>
                <div className="flex flex-wrap gap-2">
                  {t.profile.trades.map((tradeLabel, idx) => {
                    const active = selectedTradeIndex === idx;
                    return (
                      <button
                        key={tradeLabel}
                        type="button"
                        onClick={() => setSelectedTradeIndex(idx)}
                        className={`min-h-[36px] rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                          active
                            ? 'bg-[#590907] text-[#E8D2B5] shadow-sm'
                            : 'border border-[#590907]/25 bg-white/45 dark:bg-white/10 text-[var(--ink-primary)] hover:bg-white/70'
                        }`}
                      >
                        {tradeLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5">
                <label className="flex items-start gap-2.5 rounded-[14px] border border-[var(--divider-color)] bg-white/35 dark:bg-white/5 p-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useDemoData}
                    onChange={(e) => setUseDemoData(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#590907] cursor-pointer shrink-0"
                  />
                  <span className="text-xs leading-snug text-[var(--ink-primary)]">
                    <span className="font-bold block">{t.auth.startWithDemoToggle}</span>
                    <span className="text-[var(--ink-secondary)]">{t.auth.demoToggleHint}</span>
                  </span>
                </label>

                <label className="flex items-center gap-2.5 text-xs font-semibold text-[var(--ink-primary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={privacyAccepted}
                    onChange={(e) => setPrivacyAccepted(e.target.checked)}
                    className="h-4 w-4 accent-[#590907] cursor-pointer shrink-0"
                  />
                  <span>{t.auth.privacyAccept}</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={isExiting}
                className="w-full min-h-[50px] flex items-center justify-center gap-2 rounded-full bg-[#590907] px-6 py-3 text-sm font-bold text-[#E8D2B5] shadow-[0_12px_28px_rgba(89,9,7,0.3)] hover:bg-[#3D0605] transition cursor-pointer"
              >
                <span>{t.auth.createAccountButton}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          )}
        </section>
      </main>

      <footer className="relative z-10 mx-auto w-full max-w-5xl text-center text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1C1917]/70 dark:text-[#E8D2B5]/65">
        {t.tagline}
      </footer>
    </div>
  );
};
