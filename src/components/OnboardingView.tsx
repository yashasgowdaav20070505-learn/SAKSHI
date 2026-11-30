import React, { useState } from 'react';
import { ArrowRight, Check, Lock, Mic, ShieldCheck } from 'lucide-react';
import type { LanguageCode } from '../types/ledger';
import { TRANSLATIONS } from '../i18n/translations';

interface OnboardingViewProps {
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  onComplete: (options: {
    displayName: string;
    primaryTrade: string;
    useDemoData: boolean;
  }) => void;
}

const LANGUAGES: Array<{ code: LanguageCode; label: string; native: string }> = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'kn', label: 'Kannada', native: 'ಕನ್ನಡ' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी' },
];

export const OnboardingView: React.FC<OnboardingViewProps> = ({
  language,
  onLanguageChange,
  onComplete,
}) => {
  const t = TRANSLATIONS[language];
  const [displayName, setDisplayName] = useState('Ramesh');
  const [selectedTrade, setSelectedTrade] = useState(t.onboarding.trades[0]);
  const [privacyAccepted, setPrivacyAccepted] = useState(true);

  const handleLangSelect = (code: LanguageCode) => {
    onLanguageChange(code);
    const nextTrades = TRANSLATIONS[code].onboarding.trades;
    setSelectedTrade(nextTrades[0]);
  };

  return (
    <div className="editorial-canvas relative min-h-screen w-full overflow-hidden flex items-center justify-center px-4 py-8 md:py-12">
      {/* Architectural Diagonal Deep Burgundy Accent Stripe */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div
          className="absolute -left-1/4 top-[22%] h-[340px] w-[160%] -rotate-12 bg-[#590907]/85 dark:bg-[#590907]/60 shadow-2xl"
        />
        <div className="watermark-stroke absolute right-4 top-6 text-[18vw] md:text-[13vw] uppercase">
          LEDGER
        </div>
        <div className="watermark-stroke absolute left-4 bottom-4 text-[18vw] md:text-[12vw] uppercase">
          MEMORY
        </div>
      </div>

      <div className="relative z-10 w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Editorial Poster Column */}
        <div className="lg:col-span-5 rounded-[20px] bg-[#590907] p-7 md:p-8 text-[#E8D2B5] flex flex-col justify-between shadow-2xl border border-[#E8D2B5]/25">
          <div>
            <p className="micro-label text-[#E8D2B5]/80">{t.onboarding.kicker}</p>
            <div className="mt-3 flex items-center gap-3.5">
              <img
                src="/assets/aistudio/square_0e26ddec.webp"
                alt="SAKSHI"
                className="h-14 w-14 rounded-[14px] object-cover border border-[#E8D2B5]/40 shadow-md shrink-0"
              />
              <div>
                <h1 className="font-display text-4xl md:text-5xl font-bold uppercase tracking-tight text-[#E8D2B5] leading-[0.95]">
                  SAKSHI
                </h1>
                <p className="mt-1 text-sm font-medium text-[#E8D2B5]/85">
                  {t.appSubtitle}
                </p>
              </div>
            </div>
            <div className="my-6 h-px w-16 bg-[#E8D2B5]/40" />
            <h2 className="font-display text-2xl md:text-3xl font-semibold uppercase leading-tight text-[#FAF2E6]">
              {t.onboarding.title}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#E8D2B5]/85">
              {t.onboarding.subtitle}
            </p>
          </div>

          <div className="mt-8 pt-6 border-t border-[#E8D2B5]/20">
            <p className="micro-label text-[#E8D2B5]/90">{t.tagline}</p>
            <div className="mt-3 flex items-center gap-3 text-xs text-[#E8D2B5]/80">
              <Mic className="h-4 w-4 shrink-0" />
              <span>English · ಕನ್ನಡ · हिन्दी · Voice-First PWA</span>
            </div>
          </div>
        </div>

        {/* Right Frosted Glass Fast Onboarding Form */}
        <div className="lg:col-span-7 glass-panel-elevated rounded-[20px] p-6 md:p-8 flex flex-col justify-between">
          <div className="space-y-6">
            {/* Step 1: Language Switcher */}
            <div>
              <label className="micro-label block text-[var(--ink-accent)]">
                01. {t.onboarding.chooseLang}
              </label>
              <div className="mt-2.5 grid grid-cols-3 gap-2">
                {LANGUAGES.map((lang) => {
                  const active = language === lang.code;
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => handleLangSelect(lang.code)}
                      className={`min-h-[44px] rounded-full px-3 py-2 text-sm font-semibold transition cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#590907] text-[#E8D2B5] shadow-md'
                          : 'bg-[#E8D2B5]/35 text-[var(--ink-primary)] hover:bg-[#E8D2B5]/55 dark:bg-[#E8D2B5]/10 dark:text-[#E8D2B5]'
                      }`}
                    >
                      {lang.native}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Optional Name */}
            <div>
              <label
                htmlFor="onboarding-name"
                className="micro-label block text-[var(--ink-accent)]"
              >
                02. {t.onboarding.nameLabel}
              </label>
              <input
                id="onboarding-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={t.onboarding.namePlaceholder}
                className="mt-2 w-full rounded-[14px] border border-[#590907]/25 bg-white/55 dark:bg-[#1B0908]/60 dark:border-[#E8D2B5]/25 px-4 py-3 text-sm font-medium text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/60 focus:border-[#590907] focus:outline-none"
              />
            </div>

            {/* Step 3: Primary Trade */}
            <div>
              <label className="micro-label block text-[var(--ink-accent)]">
                03. {t.onboarding.tradeLabel}
              </label>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {t.onboarding.trades.map((trade) => {
                  const active = selectedTrade === trade;
                  return (
                    <button
                      key={trade}
                      type="button"
                      onClick={() => setSelectedTrade(trade)}
                      className={`min-h-[40px] rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#590907] text-[#E8D2B5]'
                          : 'border border-[#590907]/25 bg-white/35 dark:bg-white/5 dark:border-[#E8D2B5]/25 text-[var(--ink-primary)] hover:bg-white/55'
                      }`}
                    >
                      {trade}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Privacy Notice */}
            <div className="rounded-[16px] border border-[#590907]/20 bg-[#E8D2B5]/35 dark:bg-[#590907]/25 dark:border-[#E8D2B5]/25 p-4">
              <div className="flex items-start gap-3">
                <ShieldCheck className="h-5 w-5 text-[#590907] dark:text-[#E8D2B5] shrink-0 mt-0.5" />
                <div className="text-xs leading-relaxed">
                  <p className="font-bold text-[var(--ink-accent)] flex items-center gap-1.5">
                    <Lock className="h-3.5 w-3.5" />
                    {t.onboarding.privacyTitle}
                  </p>
                  <p className="mt-1 text-[var(--ink-secondary)]">{t.onboarding.privacyBody}</p>
                </div>
              </div>
              <label className="mt-3 flex items-center gap-2.5 cursor-pointer select-none">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={privacyAccepted}
                  onClick={() => setPrivacyAccepted((v) => !v)}
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                    privacyAccepted
                      ? 'border-[#590907] bg-[#590907] text-[#E8D2B5]'
                      : 'border-[#590907]/50 bg-white/60'
                  }`}
                >
                  {privacyAccepted && <Check className="h-3.5 w-3.5" />}
                </button>
                <span className="text-xs font-semibold text-[var(--ink-primary)]">
                  {t.onboarding.privacyAccept}
                </span>
              </label>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="mt-6 flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              disabled={!privacyAccepted}
              onClick={() =>
                onComplete({
                  displayName: displayName.trim() || 'Ramesh',
                  primaryTrade: selectedTrade,
                  useDemoData: true,
                })
              }
              className="flex-1 min-h-[48px] flex items-center justify-center gap-2 rounded-full bg-[#590907] px-6 py-3 text-sm font-semibold text-[#E8D2B5] shadow-lg transition hover:bg-[#3D0605] active:scale-[0.98] disabled:opacity-45 cursor-pointer"
            >
              <span>{t.onboarding.startDemo}</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </button>
            <button
              type="button"
              disabled={!privacyAccepted}
              onClick={() =>
                onComplete({
                  displayName: displayName.trim() || 'Worker',
                  primaryTrade: selectedTrade,
                  useDemoData: false,
                })
              }
              className="min-h-[48px] flex items-center justify-center gap-2 rounded-full border border-[#590907]/45 bg-white/40 dark:bg-white/10 dark:border-[#E8D2B5]/35 px-5 py-3 text-sm font-semibold text-[var(--ink-accent)] transition hover:bg-white/65 disabled:opacity-45 cursor-pointer whitespace-nowrap"
            >
              <span>{t.onboarding.startFresh}</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
