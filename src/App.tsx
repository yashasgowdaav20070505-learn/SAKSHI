import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  FileSpreadsheet,
  GitBranch,
  IndianRupee,
  LayoutDashboard,
  MessageSquare,
  Mic,
  Moon,
  Sun,
} from 'lucide-react';
import type {
  ActiveScreen,
  CorrectableTable,
  ExtractedEventDraft,
  LanguageCode,
  LedgerDatabase,
  MissingLinkAlert,
  OfflinePendingDraft,
  RateUnit,
  ThemeMode,
  VoiceExtractionResponse,
  VoiceFilterPreset,
  VoiceRoute,
} from './types/ledger';
import { TRANSLATIONS } from './i18n/translations';
import { ledgerRepository } from './services/storage';
import { buildAssistantLedgerSnapshot, computeReconciliation } from './services/reconciliation';
import { extractVoiceEventDraft } from './services/api';
import { findFuzzyEmployerMatch, findFuzzyWorksiteMatch } from './services/fuzzyMatch';
import { speakMotherTongueReply, stopBrowserSpeech } from './services/speech';
import { useOnlineStatus } from './hooks/usePWA';
import { AuthView, type AuthCompletionPayload } from './components/AuthView';
import { GlobeLanguageMenu } from './components/GlobeLanguageMenu';
import { ProfileSettingsView } from './components/ProfileSettingsView';
import { FloatingVoiceAssistant } from './components/FloatingVoiceAssistant';
import { DashboardView } from './components/DashboardView';
import { VoiceStudioView } from './components/VoiceStudioView';
import { MissingLinksView } from './components/MissingLinksView';
import { MemoryGraphView } from './components/MemoryGraphView';
import { WageIntelligenceView } from './components/WageIntelligenceView';
import { AssistantView } from './components/AssistantView';
import { ExportShareView } from './components/ExportShareView';
import { ConfirmationModal } from './components/ConfirmationModal';
import { ImmutableCorrectionModal, ResolveWageModal } from './components/ActionModals';
import { MissingLinkFixModal } from './components/MissingLinkFixModal';
import { NetworkStatusPill, OfflineIndicator, PWAInstallButton } from './components/PWAControls';

function mapVoiceRouteToScreen(route: VoiceRoute | null | undefined): ActiveScreen | null {
  switch (route) {
    case '/dashboard':
      return 'dashboard';
    case '/voice':
      return 'voice';
    case '/missing-links':
      return 'missing_links';
    case '/graph':
      return 'graph';
    case '/wages':
      return 'wages';
    case '/assistant':
      return 'assistant';
    case '/reports':
      return 'export';
    case '/profile':
      return 'profile';
    default:
      return null;
  }
}

function screenToPathname(screen: ActiveScreen): string {
  switch (screen) {
    case 'dashboard':
      return '/dashboard';
    case 'voice':
      return '/voice';
    case 'missing_links':
      return '/missing-links';
    case 'graph':
      return '/graph';
    case 'wages':
      return '/wages';
    case 'assistant':
      return '/assistant';
    case 'export':
      return '/reports';
    case 'profile':
      return '/profile';
  }
}

function pathnameToScreen(pathname: string): ActiveScreen {
  const clean = pathname.replace(/\/+$/, '') || '/dashboard';
  switch (clean) {
    case '/voice':
      return 'voice';
    case '/missing-links':
      return 'missing_links';
    case '/graph':
      return 'graph';
    case '/wages':
      return 'wages';
    case '/assistant':
      return 'assistant';
    case '/reports':
      return 'export';
    case '/profile':
      return 'profile';
    default:
      return 'dashboard';
  }
}

export default function App() {
  const [db, setDb] = useState<LedgerDatabase | null>(() => ledgerRepository.load());
  const [isSignedIn, setIsSignedIn] = useState<boolean>(() => {
    const savedDb = ledgerRepository.load();
    return Boolean(savedDb) && ledgerRepository.isSignedIn();
  });
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [language, setLanguage] = useState<LanguageCode>(() => {
    const savedDb = ledgerRepository.load();
    return savedDb?.profiles[0]?.preferred_language || ledgerRepository.loadLanguage();
  });
  const [theme, setTheme] = useState<ThemeMode>(() => ledgerRepository.loadTheme());
  const [activeScreen, setActiveScreen] = useState<ActiveScreen>(() =>
    typeof window !== 'undefined' ? pathnameToScreen(window.location.pathname) : 'dashboard'
  );

  // Keep clean SPA URLs (/dashboard, /voice, /graph, /wages, /missing-links, /reports, /profile) in sync
  useEffect(() => {
    if (!isSignedIn || typeof window === 'undefined') return;
    const desired = screenToPathname(activeScreen);
    if (window.location.pathname !== desired) {
      try {
        window.history.replaceState(null, '', desired);
      } catch {
        // ignore restricted iframe history errors
      }
    }
  }, [activeScreen, isSignedIn]);

  useEffect(() => {
    const onPopState = () => {
      setActiveScreen(pathnameToScreen(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Offline Pending Drafts queue & sequential sync lock
  const isOnline = useOnlineStatus();
  const [offlineDrafts, setOfflineDrafts] = useState<OfflinePendingDraft[]>(() =>
    ledgerRepository.loadOfflineDrafts()
  );
  const [isSyncingOffline, setIsSyncingOffline] = useState(false);
  const sequentialSyncActiveRef = useRef(false);
  const syncInFlightRef = useRef(false);
  const prevOnlineRef = useRef(isOnline);

  // Active modals & routed voice history queries
  const [pendingDraft, setPendingDraft] = useState<ExtractedEventDraft | null>(null);
  const [activeMissingLinkAlert, setActiveMissingLinkAlert] =
    useState<MissingLinkAlert | null>(null);
  const [routedAssistantQuery, setRoutedAssistantQuery] = useState<{
    id: number;
    text: string;
  } | null>(null);
  const [wageModalTarget, setWageModalTarget] = useState<{
    jobId: string;
    employerId: string;
    employerName: string;
    jobTitle: string;
  } | null>(null);
  const [correctionTarget, setCorrectionTarget] = useState<{
    table: CorrectableTable;
    recordId: string;
    label: string;
    currentValue: number;
    unitLabel: string;
  } | null>(null);

  // Universal Floating Voice Navigator state (filter preset, glowing UI highlight, two-way spoken feedback)
  const [voiceFilterState, setVoiceFilterState] = useState<{
    preset: VoiceFilterPreset | null;
    nonce: number;
  }>({ preset: null, nonce: 0 });
  const [highlightedTarget, setHighlightedTarget] = useState<{
    id: string;
    nonce: number;
  } | null>(null);
  const [spokenFeedback, setSpokenFeedback] = useState<{
    id: number;
    text: string;
    isSpeaking: boolean;
  } | null>(null);

  // Apply glowing Warm Cream highlight ring to any targeted UI button after navigation/filtering
  useEffect(() => {
    if (!highlightedTarget?.id) return;
    let cleanupEl: HTMLElement | null = null;
    let clearTimer: number | null = null;

    const handleTargetClick = () => {
      cleanupEl?.classList.remove('voice-highlight-ring');
      setHighlightedTarget(null);
    };

    const applyTimer = window.setTimeout(() => {
      const el = document.getElementById(highlightedTarget.id);
      if (!el) return;
      cleanupEl = el;
      el.classList.add('voice-highlight-ring');
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.addEventListener('click', handleTargetClick, { once: true });

      clearTimer = window.setTimeout(() => {
        el.classList.remove('voice-highlight-ring');
        setHighlightedTarget(null);
      }, 6500);
    }, 160);

    return () => {
      window.clearTimeout(applyTimer);
      if (clearTimer) window.clearTimeout(clearTimer);
      if (cleanupEl) {
        cleanupEl.classList.remove('voice-highlight-ring');
        cleanupEl.removeEventListener('click', handleTargetClick);
      }
    };
  }, [highlightedTarget, activeScreen]);

  // Auto-dismiss spoken feedback toast gently after audio finishes (keeps readable fallback visible for 9s)
  useEffect(() => {
    if (!spokenFeedback || spokenFeedback.isSpeaking) return;
    const id = window.setTimeout(() => {
      setSpokenFeedback((curr) => (curr?.id === spokenFeedback.id ? null : curr));
    }, 9000);
    return () => window.clearTimeout(id);
  }, [spokenFeedback]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'burgundy') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    ledgerRepository.saveTheme(theme);
  }, [theme]);

  const handleLanguageChange = (nextLang: LanguageCode) => {
    setLanguage(nextLang);
    ledgerRepository.saveLanguage(nextLang);
    if (db) {
      setDb(ledgerRepository.updateProfileLanguage(db, nextLang));
    }
  };

  // Process a single offline pending draft through extraction -> confirmation without duplicating
  const processOfflineDraft = useCallback(
    async (draftItem: OfflinePendingDraft, currentDb: LedgerDatabase) => {
      if (syncInFlightRef.current || !navigator.onLine) return;
      syncInFlightRef.current = true;
      setIsSyncingOffline(true);

      setOfflineDrafts((prev) =>
        ledgerRepository.saveOfflineDrafts(
          prev.map((d) =>
            d.id === draftItem.id ? { ...d, status: 'syncing', error_message: undefined } : d
          )
        )
      );

      try {
        const existingEmployers = currentDb.employers.map((e) => e.name);
        const existingWorksites = currentDb.worksites.map((w) => w.name);
        const existingJobs = currentDb.jobs.map((j) => ({
          title: j.title,
          employer: currentDb.employers.find((e) => e.id === j.employer_id)?.name || '',
          worksite: currentDb.worksites.find((w) => w.id === j.worksite_id)?.name || '',
        }));

        const ledgerSummary = buildAssistantLedgerSnapshot(
          currentDb,
          computeReconciliation(currentDb)
        );

        const { raw, draft } = await extractVoiceEventDraft({
          audioBase64: draftItem.audioBase64,
          mimeType: draftItem.mimeType,
          transcript: draftItem.transcript,
          language: draftItem.language,
          existingEmployers,
          existingWorksites,
          existingJobs,
          ledgerSummary,
        });

        if (raw.intent === 'query_account') {
          // Dequeue immediately and route query to Memory Assistant
          const remaining = ledgerRepository.removeOfflineDraft(draftItem.id);
          setOfflineDrafts(remaining);
          sequentialSyncActiveRef.current = false;
          setRoutedAssistantQuery({
            id: Date.now(),
            text: raw.transcript || draftItem.transcript || '',
          });
          setActiveScreen('assistant');
          return;
        }

        if (raw.intent === 'navigate_or_filter') {
          const remaining = ledgerRepository.removeOfflineDraft(draftItem.id);
          setOfflineDrafts(remaining);
          sequentialSyncActiveRef.current = false;
          const targetScreen = mapVoiceRouteToScreen(raw.ui_action?.target_route);
          if (targetScreen) setActiveScreen(targetScreen);
          if (raw.ui_action?.filter_preset) {
            setVoiceFilterState({ preset: raw.ui_action.filter_preset, nonce: Date.now() });
          }
          if (raw.ui_action?.highlight_element_id) {
            setHighlightedTarget({ id: raw.ui_action.highlight_element_id, nonce: Date.now() });
          }
          return;
        }

        const fuzzyMatch = findFuzzyEmployerMatch(draft.employer_name, currentDb.employers);
        const worksiteFuzzyMatch = findFuzzyWorksiteMatch(
          draft.worksite_name,
          currentDb.worksites,
          fuzzyMatch?.employer.id
        );
        setPendingDraft({
          ...draft,
          fuzzy_employer_match: fuzzyMatch,
          fuzzy_worksite_match: worksiteFuzzyMatch,
          source_offline_draft_id: draftItem.id,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to sync draft right now.';
        sequentialSyncActiveRef.current = false;
        setOfflineDrafts((prev) =>
          ledgerRepository.saveOfflineDrafts(
            prev.map((d) =>
              d.id === draftItem.id ? { ...d, status: 'error', error_message: msg } : d
            )
          )
        );
      } finally {
        syncInFlightRef.current = false;
        setIsSyncingOffline(false);
      }
    },
    []
  );

  // Trigger sequential sync automatically when connectivity returns (offline -> online)
  useEffect(() => {
    const justReconnected = !prevOnlineRef.current && isOnline;
    prevOnlineRef.current = isOnline;

    if (
      justReconnected &&
      db &&
      offlineDrafts.length > 0 &&
      !pendingDraft &&
      !syncInFlightRef.current
    ) {
      sequentialSyncActiveRef.current = true;
      void processOfflineDraft(offlineDrafts[0], db);
    }
  }, [isOnline, db, offlineDrafts, pendingDraft, processOfflineDraft]);

  const advanceSequentialSyncIfActive = (
    remainingQueue: OfflinePendingDraft[],
    latestDb: LedgerDatabase
  ) => {
    if (!sequentialSyncActiveRef.current) return;
    if (!navigator.onLine || remainingQueue.length === 0) {
      sequentialSyncActiveRef.current = false;
      return;
    }
    const nextItem = remainingQueue[0];
    if (nextItem) {
      window.setTimeout(() => {
        void processOfflineDraft(nextItem, latestDb);
      }, 150);
    }
  };

  const t = TRANSLATIONS[language];

  const reconciliation = useMemo(
    () => (db ? computeReconciliation(db) : null),
    [db]
  );

  const handleAuthComplete = (payload: AuthCompletionPayload) => {
    let nextDb: LedgerDatabase;
    if (payload.mode === 'signin' && db) {
      // Restore existing local ledger and sync active language
      nextDb = ledgerRepository.updateProfileLanguage(db, language);
      ledgerRepository.setSignedIn(true);
    } else if (payload.mode === 'google' && db) {
      nextDb = ledgerRepository.updateProfileLanguage(db, language);
      ledgerRepository.setSignedIn(true);
    } else if (payload.useDemoData) {
      nextDb = ledgerRepository.initializeDemo(language, payload.displayName, payload.primaryTrade, {
        phone: payload.phone,
        email: payload.email,
        home_location: payload.homeLocation,
        auth_provider: payload.authProvider,
      });
    } else {
      nextDb = ledgerRepository.initializeEmpty(language, payload.displayName, payload.primaryTrade, {
        phone: payload.phone,
        email: payload.email,
        home_location: payload.homeLocation,
        auth_provider: payload.authProvider,
      });
    }
    setDb(nextDb);
    setIsSignedIn(true);
    setActiveScreen('dashboard');
  };

  const handleSignOut = () => {
    if (isSigningOut) return;
    stopBrowserSpeech();
    setIsSigningOut(true);
    window.setTimeout(() => {
      ledgerRepository.setSignedIn(false);
      setIsSignedIn(false);
      setIsSigningOut(false);
      setActiveScreen('dashboard');
    }, 450);
  };

  // Frosted-Glass Login & Registration Screen before entering main workspace
  if (!isSignedIn || !db || !reconciliation) {
    return (
      <AuthView
        language={language}
        hasExistingLedger={Boolean(db)}
        onLanguageChange={handleLanguageChange}
        onComplete={handleAuthComplete}
      />
    );
  }

  const workerProfile = db.profiles[0];
  const workerInitials = (workerProfile?.display_name || 'R')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  const navItems: Array<{
    id: ActiveScreen;
    label: string;
    icon: React.ReactNode;
    badgeCount?: number;
  }> = [
    { id: 'dashboard', label: t.nav.dashboard, icon: <LayoutDashboard className="h-4 w-4" /> },
    {
      id: 'voice',
      label: t.nav.voice,
      icon: <Mic className="h-4 w-4" />,
      badgeCount: offlineDrafts.length,
    },
    {
      id: 'missing_links',
      label: t.nav.missingLinks,
      icon: <AlertTriangle className="h-4 w-4" />,
      badgeCount: reconciliation.missingLinks.length,
    },
    { id: 'graph', label: t.nav.graph, icon: <GitBranch className="h-4 w-4" /> },
    { id: 'wages', label: t.nav.wages, icon: <IndianRupee className="h-4 w-4" /> },
    { id: 'assistant', label: t.nav.assistant, icon: <MessageSquare className="h-4 w-4" /> },
    { id: 'export', label: t.nav.export, icon: <FileSpreadsheet className="h-4 w-4" /> },
  ];

  const finalizeSyncedDraft = (sourceDraftId: string | undefined, latestDb: LedgerDatabase) => {
    if (!sourceDraftId) return;
    const remaining = ledgerRepository.removeOfflineDraft(sourceDraftId);
    setOfflineDrafts(remaining);
    advanceSequentialSyncIfActive(remaining, latestDb);
  };

  const handleConfirmDraft = (editedDraft: ExtractedEventDraft, asPending: boolean) => {
    const sourceId = editedDraft.source_offline_draft_id;
    const nextDb = ledgerRepository.commitEventDraft(
      db,
      editedDraft,
      asPending ? 'awaiting_confirmation' : 'confirmed'
    );
    setDb(nextDb);
    setPendingDraft(null);
    finalizeSyncedDraft(sourceId, nextDb);
  };

  const handleDiscardPendingDraft = () => {
    const sourceId = pendingDraft?.source_offline_draft_id;
    setPendingDraft(null);
    if (sourceId) {
      // Stop auto-advancing if user explicitly discards, and remove discarded draft cleanly
      sequentialSyncActiveRef.current = false;
      setOfflineDrafts(ledgerRepository.removeOfflineDraft(sourceId));
    }
  };

  const handleSaveMissingWage = (
    rateAmount: number,
    rateUnit: RateUnit,
    effectiveFrom: string,
    notes: string
  ) => {
    if (!wageModalTarget) return;
    const nextDb = ledgerRepository.resolveMissingWageAgreement(
      db,
      wageModalTarget.jobId,
      wageModalTarget.employerId,
      rateAmount,
      rateUnit,
      effectiveFrom,
      notes
    );
    setDb(nextDb);
    setWageModalTarget(null);
  };

  const handleSaveCorrection = (newValue: number, reason: string) => {
    if (!correctionTarget) return;
    const nextDb = ledgerRepository.applyImmutableCorrection(
      db,
      correctionTarget.table,
      correctionTarget.recordId,
      newValue,
      reason
    );
    setDb(nextDb);
    setCorrectionTarget(null);
  };

  const handleStartSequentialSync = () => {
    if (!isOnline || offlineDrafts.length === 0 || syncInFlightRef.current || pendingDraft) return;
    sequentialSyncActiveRef.current = true;
    void processOfflineDraft(offlineDrafts[0], db);
  };

  const triggerSpokenReply = (replyText: string) => {
    const cleanReply = replyText.trim();
    if (!cleanReply) return;
    const feedbackId = Date.now();
    setSpokenFeedback({ id: feedbackId, text: cleanReply, isSpeaking: true });

    const res = speakMotherTongueReply(cleanReply, language, {
      onEnd: () => {
        setSpokenFeedback((curr) =>
          curr?.id === feedbackId ? { ...curr, isSpeaking: false } : curr
        );
      },
      onError: () => {
        setSpokenFeedback((curr) =>
          curr?.id === feedbackId ? { ...curr, isSpeaking: false } : curr
        );
      },
    });
    if (!res.started) {
      setSpokenFeedback({ id: feedbackId, text: cleanReply, isSpeaking: false });
    }
  };

  const applyUiAction = (raw: VoiceExtractionResponse, speakToast = true) => {
    const action = raw.ui_action;
    const spokenText = raw.spoken_response || action?.spoken_reply;
    if (speakToast && spokenText) {
      triggerSpokenReply(spokenText);
    }
    const targetScreen = mapVoiceRouteToScreen(action?.target_route);
    if (targetScreen) {
      setActiveScreen(targetScreen);
    }
    if (action?.filter_preset) {
      setVoiceFilterState({ preset: action.filter_preset, nonce: Date.now() });
    }
    if (action?.highlight_element_id) {
      setHighlightedTarget({ id: action.highlight_element_id, nonce: Date.now() });
    }
  };

  const handleVoiceNavigatorResolved = ({
    raw,
    draft,
    fromLiveAssistant,
  }: {
    raw: VoiceExtractionResponse;
    draft: ExtractedEventDraft;
    fromLiveAssistant: boolean;
  }): { opensModal: boolean } => {
    const action = raw.ui_action;
    const spokenText = raw.spoken_response || action?.spoken_reply;

    // When triggered from the Live Inline Pill, the pill itself speaks & renders captions inline
    if (!fromLiveAssistant && spokenText) {
      triggerSpokenReply(spokenText);
    }

    if (raw.intent === 'query_account') {
      const targetScreen = mapVoiceRouteToScreen(action?.target_route);
      if (targetScreen === 'assistant') {
        setRoutedAssistantQuery({ id: Date.now(), text: raw.transcript || draft.transcript });
        setActiveScreen('assistant');
      } else if (targetScreen) {
        setActiveScreen(targetScreen);
      }
      if (action?.filter_preset) {
        setVoiceFilterState({ preset: action.filter_preset, nonce: Date.now() });
      }
      if (action?.highlight_element_id) {
        setHighlightedTarget({ id: action.highlight_element_id, nonce: Date.now() });
      }
      return { opensModal: false };
    }

    if (raw.intent === 'navigate_or_filter') {
      const targetScreen = mapVoiceRouteToScreen(action?.target_route);
      if (targetScreen) {
        setActiveScreen(targetScreen);
      }
      if (action?.filter_preset) {
        setVoiceFilterState({ preset: action.filter_preset, nonce: Date.now() });
      }
      if (action?.highlight_element_id) {
        setHighlightedTarget({ id: action.highlight_element_id, nonce: Date.now() });
      }
      return { opensModal: false };
    }

    // Recording or correcting ledger work/payment/wage/advance/deduction/promise -> open pre-filled Confirmation Modal
    const fuzzyMatch = findFuzzyEmployerMatch(draft.employer_name, db.employers);
    const worksiteFuzzyMatch = findFuzzyWorksiteMatch(
      draft.worksite_name,
      db.worksites,
      fuzzyMatch?.employer.id
    );
    setPendingDraft({
      ...draft,
      fuzzy_employer_match: fuzzyMatch,
      fuzzy_worksite_match: worksiteFuzzyMatch,
    });
    return { opensModal: true };
  };

  return (
    <>
      <div
        className={`editorial-canvas relative min-h-screen w-full text-[var(--ink-primary)] ${
          isSigningOut ? 'animate-auth-exit' : 'animate-page-enter'
        }`}
      >
      {/* Architectural Diagonal Deep Burgundy Accent Stripe for Visible Glass Refraction */}
      <div aria-hidden="true" className="no-print pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-[20%] top-[28%] h-[260px] md:h-[340px] w-[150%] -rotate-12 bg-[#590907]/58 dark:bg-[#590907]/55 shadow-2xl" />
        <div className="absolute -right-[15%] bottom-[6%] h-[160px] w-[90%] -rotate-12 bg-[#E8D2B5]/24 dark:bg-[#E8D2B5]/08" />
      </div>

      {/* Main Responsive Shell: Tablet (768px) Compact Icon-Rail Sidebar -> Desktop (1280px+) Expanded Frosted Sidebar */}
      <div className="relative z-10 flex min-h-screen">
        {/* Tablet Icon-Rail (md) & Desktop Expanded Frosted Glass Sidebar (xl) */}
        <aside className="no-print hidden md:flex md:flex-col md:w-[88px] xl:w-[264px] shrink-0 p-3 xl:p-4">
          <div className="glass-panel-elevated sticky top-4 flex h-[calc(100vh-2rem)] flex-col justify-between rounded-[20px] p-2.5 xl:p-5">
            <div>
              {/* Brand Wordmark + Logo (Compact tile on Tablet icon-rail, logo + wordmark on Desktop) */}
              <button
                type="button"
                onClick={() => setActiveScreen('dashboard')}
                title="SAKSHI"
                className="w-full text-center xl:text-left cursor-pointer"
              >
                <div className="hidden xl:flex items-center gap-3">
                  <img
                    src="/assets/aistudio/square_0e26ddec.webp"
                    alt="SAKSHI"
                    className="h-11 w-11 rounded-[12px] object-cover border border-[#590907]/25 shadow-sm shrink-0"
                  />
                  <div className="min-w-0">
                    <span className="block font-display text-2xl font-bold uppercase tracking-tight text-[var(--ink-accent)] leading-none">
                      SAKSHI
                    </span>
                    <span className="block mt-1 text-[11px] font-medium text-[var(--ink-secondary)] truncate">
                      {t.appSubtitle}
                    </span>
                  </div>
                </div>
                <img
                  src="/assets/aistudio/square_0e26ddec.webp"
                  alt="SAKSHI"
                  className="xl:hidden mx-auto h-11 w-11 rounded-[12px] object-cover border border-[#590907]/25 shadow-sm"
                />
              </button>

              {/* Navigation Links */}
              <nav className="mt-6 xl:mt-7 space-y-1.5" aria-label="Primary Navigation">
                {navItems.map((item) => {
                  const active = activeScreen === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveScreen(item.id)}
                      title={item.label}
                      aria-label={item.label}
                      className={`relative w-full min-h-[44px] flex items-center justify-center xl:justify-start gap-3 rounded-full px-2.5 xl:px-4 py-2.5 text-sm font-semibold transition cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#590907] text-[#E8D2B5] shadow-md'
                          : 'text-[var(--ink-primary)] hover:bg-white/35 dark:hover:bg-white/10'
                      }`}
                    >
                      <span className="relative shrink-0">
                        {item.icon}
                        {item.badgeCount && item.badgeCount > 0 ? (
                          <span
                            className={`xl:hidden absolute -right-2 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 font-mono-num text-[9px] font-bold ${
                              active
                                ? 'bg-[#E8D2B5] text-[#590907]'
                                : 'bg-[#590907] text-[#E8D2B5]'
                            }`}
                          >
                            {item.badgeCount}
                          </span>
                        ) : null}
                      </span>
                      <span className="hidden xl:inline truncate flex-1 text-left">
                        {item.label}
                      </span>
                      {item.badgeCount && item.badgeCount > 0 ? (
                        <span
                          className={`hidden xl:inline font-mono-num text-[11px] font-bold ${
                            active ? 'text-[#E8D2B5]' : 'text-[var(--status-amber)]'
                          }`}
                        >
                          {item.badgeCount}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* Sidebar Bottom Controls: Theme Toggle, PWA Install & Worker Profile */}
            <div className="space-y-2.5 xl:space-y-3 border-t border-[var(--divider-color)] pt-3.5 xl:pt-4">
              <button
                type="button"
                onClick={() => setTheme((prev) => (prev === 'sage' ? 'burgundy' : 'sage'))}
                title={theme === 'sage' ? t.theme.burgundyDark : t.theme.sageGlass}
                aria-label={theme === 'sage' ? t.theme.burgundyDark : t.theme.sageGlass}
                className="w-full min-h-[42px] flex items-center justify-center xl:justify-between gap-2 rounded-full border border-[var(--glass-border)] bg-white/35 dark:bg-white/10 px-2.5 xl:px-4 py-2 text-xs font-semibold text-[var(--ink-primary)] hover:bg-white/55 dark:hover:bg-white/15 transition cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  {theme === 'sage' ? (
                    <Moon className="h-4 w-4 xl:h-3.5 xl:w-3.5 text-[var(--ink-accent)]" />
                  ) : (
                    <Sun className="h-4 w-4 xl:h-3.5 xl:w-3.5 text-[var(--ink-accent)]" />
                  )}
                  <span className="hidden xl:inline">
                    {theme === 'sage' ? t.theme.burgundyDark : t.theme.sageGlass}
                  </span>
                </span>
              </button>

              <div className="hidden xl:block">
                <PWAInstallButton t={t} />
              </div>

              <button
                type="button"
                onClick={() => setActiveScreen('profile')}
                title={t.nav.profile}
                className={`w-full flex items-center justify-center xl:justify-start gap-2.5 rounded-[14px] p-1.5 xl:p-2 text-left transition cursor-pointer ${
                  activeScreen === 'profile'
                    ? 'bg-[#590907] text-[#E8D2B5]'
                    : 'hover:bg-white/40 dark:hover:bg-white/10 text-[var(--ink-primary)]'
                }`}
              >
                {workerProfile?.avatar_url ? (
                  <img
                    src={workerProfile.avatar_url}
                    alt={workerProfile.display_name}
                    className="h-9 w-9 rounded-full object-cover border border-[#590907]/40 shrink-0"
                  />
                ) : (
                  <span
                    className={`h-9 w-9 rounded-full flex items-center justify-center font-display text-sm font-bold shrink-0 ${
                      activeScreen === 'profile'
                        ? 'bg-[#E8D2B5] text-[#590907]'
                        : 'bg-[#590907] text-[#E8D2B5]'
                    }`}
                  >
                    {workerInitials}
                  </span>
                )}
                <div className="hidden xl:block min-w-0 flex-1">
                  <p className="text-xs font-bold truncate leading-tight">
                    {workerProfile?.display_name || 'Ramesh'}
                  </p>
                  <p
                    className={`text-[10px] truncate leading-tight mt-0.5 ${
                      activeScreen === 'profile'
                        ? 'text-[#E8D2B5]/80'
                        : 'text-[var(--ink-secondary)]'
                    }`}
                  >
                    {workerProfile?.primary_trade}
                  </p>
                </div>
              </button>
            </div>
          </div>
        </aside>

        {/* Right Workspace Column — generous bottom clearance above fixed bottom nav & voice FAB */}
        <div className="flex-1 flex flex-col min-w-0 pb-36 md:pb-28">
          {/* Persistent Top Bar (Compact, Single-Row on 375px+, Network Status Pill + Sleek Globe Switcher + Profile Avatar) */}
          <header className="no-print sticky top-0 z-30 px-3 sm:px-4 pt-3 md:px-6 lg:px-8">
            <div className="glass-panel-elevated mx-auto max-w-6xl flex items-center justify-between gap-2 sm:gap-3 rounded-full px-3 sm:px-4 py-2 md:px-5">
              {/* Mobile Brand / Tablet & Desktop Section Title + Network Status Pill */}
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setActiveScreen('dashboard')}
                  className="flex items-center gap-2 shrink-0 md:hidden cursor-pointer"
                >
                  <img
                    src="/assets/aistudio/square_0e26ddec.webp"
                    alt="SAKSHI"
                    className="h-8 w-8 rounded-[9px] object-cover border border-[#590907]/25 shadow-sm shrink-0"
                  />
                  <span className="font-display text-lg sm:text-xl font-bold uppercase tracking-tight text-[var(--ink-accent)] whitespace-nowrap">
                    SAKSHI
                  </span>
                </button>
                <span className="hidden md:inline font-display text-lg font-bold uppercase tracking-wide text-[var(--ink-primary)] whitespace-nowrap truncate">
                  {activeScreen === 'profile'
                    ? t.nav.profile
                    : navItems.find((i) => i.id === activeScreen)?.label}
                </span>

                <NetworkStatusPill
                  isOnline={isOnline}
                  pendingCount={offlineDrafts.length}
                  isSyncing={isSyncingOffline}
                  onSyncClick={() => {
                    if (isOnline && offlineDrafts.length > 0) {
                      setActiveScreen('voice');
                      handleStartSequentialSync();
                    } else {
                      setActiveScreen('voice');
                    }
                  }}
                />
              </div>

              {/* Right Utility Cluster: Quick Voice CTA + Sleek Globe Language Switcher + Mobile Theme + Profile Avatar */}
              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveScreen('voice')}
                  className="hidden md:flex min-h-[38px] items-center gap-2 rounded-full bg-[#590907] px-4 py-1.5 text-xs font-semibold text-[#E8D2B5] hover:bg-[#3D0605] transition cursor-pointer whitespace-nowrap"
                >
                  <Mic className="h-3.5 w-3.5" />
                  <span>{t.dashboard.tapToSpeak}</span>
                </button>

                <GlobeLanguageMenu
                  language={language}
                  onChange={handleLanguageChange}
                  ariaLabel={t.header.selectLanguage}
                />

                <button
                  type="button"
                  onClick={() => setTheme((prev) => (prev === 'sage' ? 'burgundy' : 'sage'))}
                  className="md:hidden min-h-[36px] min-w-[36px] sm:min-h-[38px] sm:min-w-[38px] flex items-center justify-center rounded-full border border-[var(--glass-border)] bg-white/35 dark:bg-white/10 text-[var(--ink-primary)] cursor-pointer"
                  aria-label="Toggle theme"
                >
                  {theme === 'sage' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
                </button>

                <div className="hidden sm:block xl:hidden">
                  <PWAInstallButton t={t} />
                </div>

                {/* Worker Profile Avatar Button */}
                <button
                  type="button"
                  onClick={() => setActiveScreen('profile')}
                  aria-label={t.header.profileTooltip}
                  title={t.header.profileTooltip}
                  className={`min-h-[36px] min-w-[36px] sm:min-h-[38px] sm:min-w-[38px] rounded-full overflow-hidden flex items-center justify-center transition cursor-pointer shrink-0 ${
                    activeScreen === 'profile'
                      ? 'ring-2 ring-[#590907] dark:ring-[#E8D2B5] ring-offset-2 ring-offset-transparent'
                      : 'border border-[#590907]/45 dark:border-[#E8D2B5]/45 hover:scale-105'
                  }`}
                >
                  {workerProfile?.avatar_url ? (
                    <img
                      src={workerProfile.avatar_url}
                      alt={workerProfile.display_name}
                      className="h-9 w-9 object-cover"
                    />
                  ) : (
                    <span className="h-9 w-9 bg-[#590907] text-[#E8D2B5] flex items-center justify-center font-display text-sm font-bold">
                      {workerInitials}
                    </span>
                  )}
                </button>
              </div>
            </div>
          </header>

          {/* Main Active Screen Content */}
          <main className="mx-auto w-full max-w-6xl px-3 sm:px-4 pt-5 md:px-6 lg:px-8">
            {activeScreen === 'dashboard' && (
              <DashboardView
                db={db}
                reconciliation={reconciliation}
                t={t}
                onTapToSpeak={() => setActiveScreen('voice')}
                onResolveAlert={(alert) => setActiveMissingLinkAlert(alert)}
                onConfirmPending={(table, recordId) =>
                  setDb(ledgerRepository.confirmPendingRecord(db, table, recordId))
                }
                onOpenCorrection={(table, recordId, label, currentValue, unitLabel) =>
                  setCorrectionTarget({ table, recordId, label, currentValue, unitLabel })
                }
                onClearDemoData={() => setDb(ledgerRepository.clearDemoData(db))}
                onLoadDemoData={() =>
                  setDb(
                    ledgerRepository.initializeDemo(
                      language,
                      db.profiles[0]?.display_name,
                      db.profiles[0]?.primary_trade
                    )
                  )
                }
                onNavigateWages={() => setActiveScreen('wages')}
                onNavigateMissingLinks={() => setActiveScreen('missing_links')}
              />
            )}

            {activeScreen === 'voice' && (
              <VoiceStudioView
                db={db}
                reconciliation={reconciliation}
                language={language}
                t={t}
                isOnline={isOnline}
                offlineDrafts={offlineDrafts}
                isSyncingOffline={isSyncingOffline}
                onDraftExtracted={(draft, spokenReply) => {
                  setPendingDraft(draft);
                  if (spokenReply) triggerSpokenReply(spokenReply);
                }}
                onNavigateOrFilter={(raw) => applyUiAction(raw, true)}
                onQueryAccountAnswered={(raw) => {
                  const spoken = raw.spoken_response || raw.ui_action?.spoken_reply;
                  if (spoken) triggerSpokenReply(spoken);
                  if (raw.ui_action?.target_route === '/assistant') {
                    setRoutedAssistantQuery({ id: Date.now(), text: raw.transcript });
                    setActiveScreen('assistant');
                  }
                }}
                onEnqueueOfflineDraft={(draft) =>
                  setOfflineDrafts(ledgerRepository.enqueueOfflineDraft(draft))
                }
                onRemoveOfflineDraft={(draftId) =>
                  setOfflineDrafts(ledgerRepository.removeOfflineDraft(draftId))
                }
                onSyncAllOfflineDrafts={handleStartSequentialSync}
                onSyncSingleOfflineDraft={(draftItem) => {
                  sequentialSyncActiveRef.current = false;
                  void processOfflineDraft(draftItem, db);
                }}
              />
            )}

            {activeScreen === 'missing_links' && (
              <MissingLinksView
                alerts={reconciliation.missingLinks}
                t={t}
                onResolveAlert={(alert) => setActiveMissingLinkAlert(alert)}
              />
            )}

            {activeScreen === 'graph' && (
              <MemoryGraphView
                db={db}
                reconciliation={reconciliation}
                t={t}
                onResolveMissingWage={(jobId, employerId, employerName, jobTitle) =>
                  setWageModalTarget({ jobId, employerId, employerName, jobTitle })
                }
                onOpenCorrection={(table, recordId, label, currentValue, unitLabel) =>
                  setCorrectionTarget({ table, recordId, label, currentValue, unitLabel })
                }
              />
            )}

            {activeScreen === 'wages' && (
              <WageIntelligenceView
                db={db}
                reconciliation={reconciliation}
                t={t}
                externalFilterPreset={voiceFilterState.preset}
                externalFilterNonce={voiceFilterState.nonce}
                onResolveMissingWage={(jobId, employerId, employerName, jobTitle) =>
                  setWageModalTarget({ jobId, employerId, employerName, jobTitle })
                }
                onQuickLogPayment={(draft) => setPendingDraft(draft)}
                onReviewDeduction={(dedId) =>
                  setDb(ledgerRepository.markDeductionReviewed(db, dedId))
                }
              />
            )}

            {activeScreen === 'assistant' && (
              <AssistantView
                db={db}
                reconciliation={reconciliation}
                language={language}
                t={t}
                routedQuery={routedAssistantQuery}
                onRoutedQueryConsumed={() => setRoutedAssistantQuery(null)}
              />
            )}

            {activeScreen === 'export' && (
              <ExportShareView
                db={db}
                reconciliation={reconciliation}
                t={t}
                externalFilterPreset={voiceFilterState.preset}
                externalFilterNonce={voiceFilterState.nonce}
                onCreateShareLink={(empId, mins, notes, phone) => {
                  const { db: nextDb } = ledgerRepository.createConsentShareLink(
                    db,
                    empId,
                    mins,
                    notes,
                    phone
                  );
                  setDb(nextDb);
                }}
                onRevokeShareLink={(linkId) =>
                  setDb(ledgerRepository.revokeConsentShareLink(db, linkId))
                }
              />
            )}

            {activeScreen === 'profile' && workerProfile && (
              <ProfileSettingsView
                profile={workerProfile}
                language={language}
                theme={theme}
                t={t}
                onLanguageChange={handleLanguageChange}
                onThemeChange={setTheme}
                onSaveProfile={(updates) =>
                  setDb(ledgerRepository.updateWorkerProfile(db, updates))
                }
                onSignOut={handleSignOut}
              />
            )}
          </main>
        </div>
      </div>
      </div>

      {/* Top-Level Viewport-Locked Mobile Bottom Navigation Bar (Outside Transformed Page Containers) */}
      <nav
        aria-label="Mobile Navigation"
        className="no-print md:hidden sakshi-mobile-nav-fixed glass-panel-elevated border-t border-[var(--glass-border)] px-1.5 pt-1.5 shadow-[0_-10px_30px_rgba(89,9,7,0.16)]"
      >
        <div className="grid grid-cols-7 items-center gap-0.5">
          {navItems.map((item) => {
            const active = activeScreen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveScreen(item.id)}
                className={`relative min-h-[46px] min-w-0 overflow-hidden flex flex-col items-center justify-center rounded-full px-0.5 py-1 transition cursor-pointer ${
                  active
                    ? 'bg-[#590907] text-[#E8D2B5] shadow-sm'
                    : 'text-[var(--ink-primary)]'
                }`}
              >
                <span className="relative">
                  {item.icon}
                  {item.badgeCount && item.badgeCount > 0 ? (
                    <span
                      className={`absolute -right-2 -top-1.5 flex h-3.5 min-w-[14px] items-center justify-center rounded-full px-0.5 text-[8px] font-bold ${
                        active
                          ? 'bg-[#E8D2B5] text-[#590907]'
                          : 'bg-[#590907] text-[#E8D2B5]'
                      }`}
                    >
                      {item.badgeCount}
                    </span>
                  ) : null}
                </span>
                <span className="mt-0.5 text-[9px] font-semibold truncate max-w-full leading-tight">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Mandatory Worker Confirmation Modal */}
      {pendingDraft && (
        <ConfirmationModal
          draft={pendingDraft}
          db={db}
          t={t}
          onConfirm={handleConfirmDraft}
          onApplyCorrection={(table, recordId, newValue, reason) => {
            const sourceId = pendingDraft.source_offline_draft_id;
            const nextDb = ledgerRepository.applyImmutableCorrection(
              db,
              table,
              recordId,
              newValue,
              reason
            );
            setDb(nextDb);
            setPendingDraft(null);
            finalizeSyncedDraft(sourceId, nextDb);
          }}
          onDiscard={handleDiscardPendingDraft}
        />
      )}

      {/* Resolve Missing Wage Rate Modal */}
      {wageModalTarget && (
        <ResolveWageModal
          employerName={wageModalTarget.employerName}
          jobTitle={wageModalTarget.jobTitle}
          t={t}
          onSave={handleSaveMissingWage}
          onClose={() => setWageModalTarget(null)}
        />
      )}

      {/* Immutable CORRECTS Audit Modal */}
      {correctionTarget && (
        <ImmutableCorrectionModal
          recordLabel={correctionTarget.label}
          currentValue={correctionTarget.currentValue}
          unitLabel={correctionTarget.unitLabel}
          t={t}
          onSave={handleSaveCorrection}
          onClose={() => setCorrectionTarget(null)}
        />
      )}

      {/* Quick-Fix Missing-Link Frosted Glass Modal (All 5 Rules) */}
      {activeMissingLinkAlert && (
        <MissingLinkFixModal
          alert={activeMissingLinkAlert}
          db={db}
          t={t}
          onResolveWageRate={(jobId, employerId, rateAmount, rateUnit, effectiveFrom, notes) => {
            setDb(
              ledgerRepository.resolveMissingWageAgreement(
                db,
                jobId,
                employerId,
                rateAmount,
                rateUnit,
                effectiveFrom,
                notes
              )
            );
            setActiveMissingLinkAlert(null);
          }}
          onLogWorkdaysForAgreement={(jobId, employerId, duration, unit, eventDate, notes) => {
            setDb(
              ledgerRepository.logWorkdaysForAgreement(
                db,
                jobId,
                employerId,
                duration,
                unit,
                eventDate,
                notes
              )
            );
            setActiveMissingLinkAlert(null);
          }}
          onLinkRecordToJob={(table, recordId, jobId) => {
            setDb(ledgerRepository.linkRecordToJob(db, table, recordId, jobId));
            setActiveMissingLinkAlert(null);
          }}
          onResolvePromiseFulfilled={(promiseId, paidAmount, method, paymentDate, notes) => {
            setDb(
              ledgerRepository.resolvePromiseFulfilled(
                db,
                promiseId,
                paidAmount,
                method,
                paymentDate,
                notes
              )
            );
            setActiveMissingLinkAlert(null);
          }}
          onUpdatePromiseExpectedDate={(promiseId, expectedDate) => {
            setDb(ledgerRepository.updatePromiseExpectedDate(db, promiseId, expectedDate));
            setActiveMissingLinkAlert(null);
          }}
          onResolveOverduePayment={(jobId, employerId, paidAmount, method, paymentDate, notes) => {
            setDb(
              ledgerRepository.recordJobPaymentQuick(
                db,
                jobId,
                employerId,
                paidAmount,
                method,
                paymentDate,
                notes
              )
            );
            setActiveMissingLinkAlert(null);
          }}
          onLogOverduePromise={(jobId, employerId, promisedAmount, expectedDate, notes) => {
            setDb(
              ledgerRepository.recordJobPromiseQuick(
                db,
                jobId,
                employerId,
                promisedAmount,
                expectedDate,
                notes
              )
            );
            setActiveMissingLinkAlert(null);
          }}
          onArchiveDuplicate={(table, duplicateRecordId, keptRecordId, reason) => {
            setDb(
              ledgerRepository.archiveDuplicateRecord(
                db,
                table,
                duplicateRecordId,
                keptRecordId,
                reason
              )
            );
            setActiveMissingLinkAlert(null);
          }}
          onDismissDuplicate={(pairKey) => {
            setDb(ledgerRepository.dismissDuplicatePair(db, pairKey));
            setActiveMissingLinkAlert(null);
          }}
          onClose={() => setActiveMissingLinkAlert(null)}
        />
      )}

      {/* Persistent Live, Inline Morphing Floating Voice Assistant (Zero Popup Modal) */}
      <FloatingVoiceAssistant
        db={db}
        reconciliation={reconciliation}
        language={language}
        activeScreen={activeScreen}
        isOnline={isOnline}
        isModalOpen={Boolean(
          pendingDraft || activeMissingLinkAlert || wageModalTarget || correctionTarget
        )}
        spokenFeedback={spokenFeedback}
        onReplayFeedback={() => {
          if (!spokenFeedback) return;
          if (spokenFeedback.isSpeaking) {
            stopBrowserSpeech();
            setSpokenFeedback((curr) => (curr ? { ...curr, isSpeaking: false } : null));
          } else {
            triggerSpokenReply(spokenFeedback.text);
          }
        }}
        onDismissFeedback={() => {
          stopBrowserSpeech();
          setSpokenFeedback(null);
        }}
        onEnqueueOfflineDraft={(draft) =>
          setOfflineDrafts(ledgerRepository.enqueueOfflineDraft(draft))
        }
        onOfflineQueued={(msg) => triggerSpokenReply(msg)}
        onCommandResolved={handleVoiceNavigatorResolved}
      />

      <OfflineIndicator t={t} />
    </>
  );
}
