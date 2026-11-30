import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Globe,
  IndianRupee,
  LogOut,
  MapPin,
  Moon,
  Phone,
  Save,
  ShieldAlert,
  Sun,
  Trash2,
  User,
} from 'lucide-react';
import type { LanguageCode, ThemeMode, WorkerProfile } from '../types/ledger';
import type { TranslationDictionary } from '../i18n/translations';
import { SUPPORTED_LANGUAGES } from '../i18n/demoEntities';

interface ProfileSettingsViewProps {
  profile: WorkerProfile;
  language: LanguageCode;
  theme: ThemeMode;
  t: TranslationDictionary;
  onLanguageChange: (lang: LanguageCode) => void;
  onThemeChange: (theme: ThemeMode) => void;
  onSaveProfile: (
    updates: Partial<
      Pick<
        WorkerProfile,
        | 'display_name'
        | 'primary_trade'
        | 'phone'
        | 'emergency_contact_name'
        | 'emergency_contact_phone'
        | 'home_location'
        | 'preferred_currency'
        | 'avatar_url'
      >
    >
  ) => void;
  onSignOut: () => void;
}

function resizeImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const size = 240;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const ProfileSettingsView: React.FC<ProfileSettingsViewProps> = ({
  profile,
  language,
  theme,
  t,
  onLanguageChange,
  onThemeChange,
  onSaveProfile,
  onSignOut,
}) => {
  const [displayName, setDisplayName] = useState(profile.display_name || '');
  const [phone, setPhone] = useState(profile.phone || '');
  const [homeLocation, setHomeLocation] = useState(profile.home_location || '');
  const [primaryTrade, setPrimaryTrade] = useState(profile.primary_trade || t.profile.trades[0]);
  const [emergencyName, setEmergencyName] = useState(profile.emergency_contact_name || '');
  const [emergencyPhone, setEmergencyPhone] = useState(profile.emergency_contact_phone || '');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(profile.avatar_url || null);
  const [savedNotice, setSavedNotice] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDisplayName(profile.display_name || '');
    setPhone(profile.phone || '');
    setHomeLocation(profile.home_location || '');
    setPrimaryTrade(profile.primary_trade || t.profile.trades[0]);
    setEmergencyName(profile.emergency_contact_name || '');
    setEmergencyPhone(profile.emergency_contact_phone || '');
    setAvatarUrl(profile.avatar_url || null);
  }, [profile, t.profile.trades]);

  const initials = (displayName || 'W')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      setAvatarUrl(dataUrl);
      onSaveProfile({ avatar_url: dataUrl });
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 2600);
    } catch {
      // ignore invalid image files silently
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemovePhoto = () => {
    setAvatarUrl(null);
    onSaveProfile({ avatar_url: undefined });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProfile({
      display_name: displayName.trim() || profile.display_name,
      phone: phone.trim(),
      home_location: homeLocation.trim(),
      primary_trade: primaryTrade.trim() || t.profile.trades[0],
      emergency_contact_name: emergencyName.trim(),
      emergency_contact_phone: emergencyPhone.trim(),
      preferred_currency: 'INR',
      avatar_url: avatarUrl || undefined,
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 3000);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="glass-panel-elevated relative overflow-hidden rounded-[20px] p-6 md:p-7">
        <div
          aria-hidden="true"
          className="watermark-stroke pointer-events-none absolute -right-4 -top-2 text-[88px] md:text-[136px] uppercase"
        >
          WORKER
        </div>
        <div className="relative z-10 max-w-2xl">
          <p className="micro-label text-[var(--ink-accent)] flex items-center gap-1.5">
            <User className="h-3.5 w-3.5" />
            <span>{t.nav.profile}</span>
          </p>
          <h1 className="mt-1.5 font-display text-3xl md:text-4xl font-bold uppercase text-[var(--ink-primary)]">
            {t.profile.title}
          </h1>
          <p className="mt-2 text-sm text-[var(--ink-secondary)]">{t.profile.subtitle}</p>
        </div>
      </section>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Profile Photo + Preferences + Sign Out */}
        <div className="lg:col-span-4 space-y-6">
          {/* Profile Photo Card */}
          <section className="glass-panel rounded-[20px] p-6 flex flex-col items-center text-center">
            <div className="relative">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="h-28 w-28 rounded-full object-cover border-2 border-[#590907] shadow-lg"
                />
              ) : (
                <div className="h-28 w-28 rounded-full bg-[#590907] text-[#E8D2B5] border-2 border-[#E8D2B5]/60 shadow-lg flex items-center justify-center font-display text-4xl font-bold">
                  {initials}
                </div>
              )}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label={avatarUrl ? t.profile.changePhoto : t.profile.uploadPhoto}
                className="absolute bottom-0 right-0 h-9 w-9 rounded-full bg-[#590907] text-[#E8D2B5] border-2 border-[#E8D2B5] flex items-center justify-center shadow-md hover:bg-[#3D0605] transition cursor-pointer"
              >
                <Camera className="h-4 w-4" />
              </button>
            </div>

            <h2 className="mt-4 font-display text-2xl font-bold uppercase text-[var(--ink-primary)]">
              {displayName || profile.display_name}
            </h2>
            <p className="text-xs font-semibold text-[var(--ink-accent)] mt-0.5">{primaryTrade}</p>
            <p className="mt-2 text-xs text-[var(--ink-secondary)]">{t.profile.photoHint}</p>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoUpload}
              className="hidden"
            />

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full bg-[#590907] px-4 py-1.5 text-xs font-semibold text-[#E8D2B5] hover:bg-[#3D0605] transition cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5" />
                <span>{avatarUrl ? t.profile.changePhoto : t.profile.uploadPhoto}</span>
              </button>
              {avatarUrl && (
                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full border border-[#991B1B]/35 bg-white/40 dark:bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-[var(--status-crimson)] hover:bg-[#991B1B]/10 transition cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{t.profile.removePhoto}</span>
                </button>
              )}
            </div>
          </section>

          {/* Preferences Card (Currency, Language, Theme) */}
          <section className="glass-panel rounded-[20px] p-6 space-y-5">
            <h3 className="font-display text-lg font-bold uppercase text-[var(--ink-primary)]">
              {t.profile.preferencesSection}
            </h3>

            {/* Preferred Currency */}
            <div>
              <label className="micro-label text-[var(--ink-secondary)] block mb-1.5">
                {t.profile.currencyLabel}
              </label>
              <div className="min-h-[44px] flex items-center gap-2 rounded-[14px] border border-[#590907]/25 bg-white/45 dark:bg-white/10 px-3.5 text-sm font-bold text-[var(--ink-primary)]">
                <IndianRupee className="h-4 w-4 text-[var(--ink-accent)] shrink-0" />
                <span>{t.profile.currencyValue}</span>
              </div>
            </div>

            {/* App Language Grid (6 Languages) */}
            <div>
              <label className="micro-label text-[var(--ink-secondary)] flex items-center gap-1.5 mb-2">
                <Globe className="h-3.5 w-3.5 text-[var(--ink-accent)]" />
                <span>{t.profile.languageLabel}</span>
              </label>
              <div className="grid grid-cols-2 gap-2">
                {SUPPORTED_LANGUAGES.map((opt) => {
                  const active = language === opt.code;
                  return (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => onLanguageChange(opt.code)}
                      className={`min-h-[40px] rounded-[12px] px-3 py-2 text-left text-xs font-bold transition cursor-pointer ${
                        active
                          ? 'bg-[#590907] text-[#E8D2B5] shadow-sm'
                          : 'border border-[var(--divider-color)] bg-white/40 dark:bg-white/10 text-[var(--ink-primary)] hover:bg-white/65'
                      }`}
                    >
                      <span className="block truncate">{opt.nativeName}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Appearance Theme Toggle */}
            <div>
              <label className="micro-label text-[var(--ink-secondary)] block mb-2">
                {t.profile.themeLabel}
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onThemeChange('sage')}
                  className={`min-h-[40px] flex items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold transition cursor-pointer ${
                    theme === 'sage'
                      ? 'bg-[#590907] text-[#E8D2B5]'
                      : 'border border-[var(--divider-color)] bg-white/40 dark:bg-white/10 text-[var(--ink-primary)]'
                  }`}
                >
                  <Sun className="h-3.5 w-3.5" />
                  <span>{t.theme.sageGlass}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onThemeChange('burgundy')}
                  className={`min-h-[40px] flex items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold transition cursor-pointer ${
                    theme === 'burgundy'
                      ? 'bg-[#590907] text-[#E8D2B5] ring-1 ring-[#E8D2B5]/40'
                      : 'border border-[var(--divider-color)] bg-white/40 dark:bg-white/10 text-[var(--ink-primary)]'
                  }`}
                >
                  <Moon className="h-3.5 w-3.5" />
                  <span>{t.theme.burgundyDark}</span>
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* Right Column: Editable Identity, Trade & Emergency Contact */}
        <div className="lg:col-span-8 space-y-6">
          {/* Personal & Trade Section */}
          <section className="glass-panel rounded-[20px] p-6 space-y-5">
            <h2 className="font-display text-xl font-bold uppercase text-[var(--ink-primary)]">
              {t.profile.personalSection}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="micro-label text-[var(--ink-secondary)] block mb-1.5">
                  {t.profile.fullNameLabel}
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ink-secondary)]" />
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full min-h-[46px] rounded-[14px] border border-[#590907]/25 bg-white/55 dark:bg-black/25 dark:border-[#E8D2B5]/25 pl-10 pr-4 text-sm text-[var(--ink-primary)] focus:border-[#590907] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="micro-label text-[var(--ink-secondary)] block mb-1.5">
                  {t.profile.phoneLabel}
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ink-secondary)]" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98450 11223"
                    className="w-full min-h-[46px] rounded-[14px] border border-[#590907]/25 bg-white/55 dark:bg-black/25 dark:border-[#E8D2B5]/25 pl-10 pr-4 text-sm text-[var(--ink-primary)] focus:border-[#590907] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="micro-label text-[var(--ink-secondary)] block mb-1.5">
                {t.profile.homeLocationLabel}
              </label>
              <div className="relative">
                <MapPin className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ink-secondary)]" />
                <input
                  type="text"
                  value={homeLocation}
                  onChange={(e) => setHomeLocation(e.target.value)}
                  className="w-full min-h-[46px] rounded-[14px] border border-[#590907]/25 bg-white/55 dark:bg-black/25 dark:border-[#E8D2B5]/25 pl-10 pr-4 text-sm text-[var(--ink-primary)] focus:border-[#590907] focus:outline-none"
                />
              </div>
            </div>

            {/* Primary Work Trade (5 Focused Options — No Certification Clutter) */}
            <div>
              <label className="micro-label text-[var(--ink-secondary)] block mb-2">
                {t.profile.tradeLabel}
              </label>
              <div className="flex flex-wrap gap-2">
                {t.profile.trades.map((trade) => {
                  const active = primaryTrade.toLowerCase() === trade.toLowerCase();
                  return (
                    <button
                      key={trade}
                      type="button"
                      onClick={() => setPrimaryTrade(trade)}
                      className={`min-h-[40px] rounded-full px-4 py-2 text-xs sm:text-sm font-semibold transition cursor-pointer ${
                        active
                          ? 'bg-[#590907] text-[#E8D2B5] shadow-md'
                          : 'border border-[#590907]/25 bg-white/45 dark:bg-white/10 text-[var(--ink-primary)] hover:bg-white/70'
                      }`}
                    >
                      {trade}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Emergency Contact Section */}
          <section className="glass-panel rounded-[20px] p-6 space-y-5">
            <h2 className="font-display text-xl font-bold uppercase text-[var(--ink-primary)] flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-[var(--ink-accent)]" />
              <span>{t.profile.emergencySection}</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="micro-label text-[var(--ink-secondary)] block mb-1.5">
                  {t.profile.emergencyNameLabel}
                </label>
                <input
                  type="text"
                  value={emergencyName}
                  onChange={(e) => setEmergencyName(e.target.value)}
                  placeholder={t.profile.emergencyNamePlaceholder}
                  className="w-full min-h-[46px] rounded-[14px] border border-[#590907]/25 bg-white/55 dark:bg-black/25 dark:border-[#E8D2B5]/25 px-4 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/60 focus:border-[#590907] focus:outline-none"
                />
              </div>

              <div>
                <label className="micro-label text-[var(--ink-secondary)] block mb-1.5">
                  {t.profile.emergencyPhoneLabel}
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ink-secondary)]" />
                  <input
                    type="tel"
                    value={emergencyPhone}
                    onChange={(e) => setEmergencyPhone(e.target.value)}
                    placeholder={t.profile.emergencyPhonePlaceholder}
                    className="w-full min-h-[46px] rounded-[14px] border border-[#590907]/25 bg-white/55 dark:bg-black/25 dark:border-[#E8D2B5]/25 pl-10 pr-4 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/60 focus:border-[#590907] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Save Action + Sign Out Bar */}
          <section className="glass-panel rounded-[20px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                id="btn-save-profile"
                type="submit"
                className="min-h-[46px] inline-flex items-center gap-2 rounded-full bg-[#590907] px-6 py-2.5 text-sm font-bold text-[#E8D2B5] shadow-[0_10px_24px_rgba(89,9,7,0.28)] hover:bg-[#3D0605] transition cursor-pointer"
              >
                <Save className="h-4 w-4" />
                <span>{t.profile.saveChanges}</span>
              </button>

              {savedNotice && (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--status-olive)]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{t.profile.savedBanner}</span>
                </span>
              )}
            </div>

            <div className="flex flex-col sm:items-end gap-1">
              <button
                type="button"
                onClick={onSignOut}
                className="min-h-[42px] inline-flex items-center justify-center gap-2 rounded-full border border-[#991B1B]/40 bg-white/45 dark:bg-white/10 px-5 py-2 text-xs font-bold text-[var(--status-crimson)] hover:bg-[#991B1B]/12 transition cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                <span>{t.profile.signOut}</span>
              </button>
              <span className="text-[11px] text-[var(--ink-secondary)]">
                {t.profile.signOutHint}
              </span>
            </div>
          </section>
        </div>
      </form>
    </div>
  );
};
