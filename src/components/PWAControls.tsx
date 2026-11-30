import React, { useState } from 'react';
import { CloudOff, Download, RefreshCw, Wifi, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWA';
import type { TranslationDictionary } from '../i18n/translations';

interface PWAInstallButtonProps {
  t: TranslationDictionary;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ t }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="flex items-center justify-center gap-2 rounded-full bg-[#590907] px-4 py-2 text-xs font-semibold text-[#E8D2B5] transition hover:bg-[#3D0605] active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="h-3.5 w-3.5" />
        <span>{t.pwa.installApp}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="flex items-center justify-center gap-2 rounded-full border border-[#590907]/40 bg-[#E8D2B5]/35 px-3.5 py-2 text-xs font-semibold text-[#590907] dark:border-[#E8D2B5]/35 dark:bg-[#590907]/40 dark:text-[#E8D2B5] transition hover:bg-[#E8D2B5]/55 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" />
          <span>{t.pwa.installIOS}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
            <div className="glass-modal w-full max-w-sm rounded-[20px] p-6 text-[var(--ink-primary)]">
              <div className="flex items-start justify-between gap-4">
                <h3 className="font-display text-xl uppercase tracking-wide text-[var(--ink-accent)]">
                  {t.pwa.iosTitle}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="rounded-full p-1.5 hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
                <li>1. {t.pwa.iosStep1}</li>
                <li>2. {t.pwa.iosStep2}</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-6 w-full rounded-full bg-[#590907] py-2.5 text-sm font-semibold text-[#E8D2B5] transition hover:bg-[#3D0605] cursor-pointer"
              >
                {t.exportView.close}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

interface NetworkStatusPillProps {
  isOnline: boolean;
  pendingCount: number;
  isSyncing: boolean;
  onSyncClick: () => void;
}

export const NetworkStatusPill: React.FC<NetworkStatusPillProps> = ({
  isOnline,
  pendingCount,
  isSyncing,
  onSyncClick,
}) => {
  if (!isOnline) {
    return (
      <button
        type="button"
        onClick={onSyncClick}
        role="status"
        aria-live="polite"
        className="inline-flex items-center gap-1.5 rounded-full border border-[#E8D2B5]/45 bg-[#590907]/90 backdrop-blur-md px-2.5 sm:px-3 py-1 text-[11px] font-semibold text-[#E8D2B5] shadow-sm transition hover:bg-[#3D0605] cursor-pointer shrink-0 max-w-full"
        title="Offline — Saved Locally"
      >
        <CloudOff className="h-3.5 w-3.5 shrink-0" />
        <span className="hidden sm:inline whitespace-nowrap">
          Offline — Saved Locally
          {pendingCount > 0 ? ` (${pendingCount})` : ''}
        </span>
        <span className="sm:hidden whitespace-nowrap">
          Offline{pendingCount > 0 ? ` · ${pendingCount}` : ''}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onSyncClick}
      role="status"
      aria-live="polite"
      className="inline-flex items-center gap-1.5 rounded-full border border-[#590907]/22 bg-[#E8D2B5]/48 dark:bg-[#260C0B]/70 dark:border-[#E8D2B5]/30 backdrop-blur-md px-2.5 sm:px-3 py-1 text-[11px] font-semibold text-[var(--ink-primary)] shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] transition hover:bg-[#E8D2B5]/70 dark:hover:bg-[#3D0605]/80 cursor-pointer shrink-0"
      title={
        pendingCount > 0
          ? `Online — ${pendingCount} offline draft(s) ready to sync`
          : 'Online — Synced locally'
      }
    >
      {isSyncing ? (
        <RefreshCw className="h-3 w-3 animate-spin text-[var(--ink-accent)] shrink-0" />
      ) : (
        <span className="h-2 w-2 rounded-full bg-[#2D5A27] dark:bg-[#7BD36B] shrink-0" />
      )}
      <Wifi className="hidden md:inline h-3 w-3 text-[var(--status-olive)] shrink-0" />
      <span className="whitespace-nowrap">
        {isSyncing
          ? 'Syncing…'
          : pendingCount > 0
            ? `Online · ${pendingCount} Draft${pendingCount > 1 ? 's' : ''}`
            : 'Online'}
      </span>
    </button>
  );
};

export const OfflineIndicator: React.FC<{ t: TranslationDictionary }> = ({ t }) => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="no-print fixed bottom-[76px] left-3 right-[86px] z-[9985] sm:hidden flex items-center justify-center gap-2 rounded-full bg-[#590907]/95 backdrop-blur-md px-3 py-2 text-[11px] font-medium text-[#E8D2B5] shadow-xl border border-[#E8D2B5]/35"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span className="truncate">{t.pwa.offlineBanner}</span>
    </div>
  );
};
