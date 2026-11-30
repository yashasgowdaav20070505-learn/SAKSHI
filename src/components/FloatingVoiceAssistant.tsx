import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, Mic, Send, Volume2, VolumeX, X } from 'lucide-react';
import type {
  ActiveScreen,
  ExtractedEventDraft,
  GlobalReconciliation,
  LanguageCode,
  LedgerDatabase,
  OfflinePendingDraft,
  VoiceExtractionResponse,
} from '../types/ledger';
import { blobToBase64 } from '../services/api';
import { stopBrowserSpeech } from '../services/speech';
import { ledgerRepository } from '../services/storage';
import { LOCAL_DEMO_MODE_BANNER, useLocalDemoMode } from '../services/localDemoParser';
import {
  createDualCaptureSession,
  flatLiveResponseToResolution,
  isVoiceStopCommand,
  sendLiveVoiceTurn,
  speakWithWatchdog,
  VOICE_MIC_RESUME_DELAY_MS,
  type CapturedVoiceTurn,
  type DualCaptureSessionHandle,
} from '../services/voiceEngine';

type LiveAssistantState = 'idle' | 'listening' | 'thinking' | 'speaking';

interface LiveAssistantCopy {
  fabLabel: string;
  listeningTag: string;
  listeningHint: string;
  thinkingTag: string;
  speakingTag: string;
  bargeInHint: string;
  stopLabel: string;
  typePlaceholder: string;
  micFallbackHint: string;
  offlineQueuedReply: string;
  farewellReply: string;
  retryReply: string;
  spokenBannerLabel: string;
  replayAudio: string;
  stopAudio: string;
}

const LIVE_COPY: Record<LanguageCode, LiveAssistantCopy> = {
  en: {
    fabLabel: 'Start Live Voice Assistant',
    listeningTag: 'Listening',
    listeningHint: 'Speak naturally… say "Stop" to end',
    thinkingTag: 'Reasoning',
    speakingTag: 'SAKSHI',
    bargeInHint: 'Tap to interrupt',
    stopLabel: 'Stop live session',
    typePlaceholder: 'Type a command or question…',
    micFallbackHint: 'Mic unavailable — type your command below',
    offlineQueuedReply: 'Saved locally to Offline Pending Drafts. It will sync once connected.',
    farewellReply: 'Okay, closing live voice assistant. Tap the mic anytime you need me.',
    retryReply: 'Sorry, I could not hear that clearly. Please try again.',
    spokenBannerLabel: 'SAKSHI Reply',
    replayAudio: 'Replay',
    stopAudio: 'Stop',
  },
  kn: {
    fabLabel: 'ಲೈವ್ ಧ್ವನಿ ಸಹಾಯಕ ಪ್ರಾರಂಭಿಸಿ',
    listeningTag: 'ಕೇಳುತ್ತಿದೆ',
    listeningHint: 'ಸಹಜವಾಗಿ ಮಾತನಾಡಿ… ನಿಲ್ಲಿಸಲು "ನಿಲ್ಲಿಸಿ" ಹೇಳಿ',
    thinkingTag: 'ಪರಿಶೀಲಿಸುತ್ತಿದೆ',
    speakingTag: 'ಸಾಕ್ಷಿ',
    bargeInHint: 'ಮತ್ತೆ ಮಾತನಾಡಲು ಒತ್ತಿ',
    stopLabel: 'ಲೈವ್ ಸೆಷನ್ ನಿಲ್ಲಿಸಿ',
    typePlaceholder: 'ಆದೇಶ ಅಥವಾ ಪ್ರಶ್ನೆ ಬರೆಯಿರಿ…',
    micFallbackHint: 'ಮೈಕ್ ಲಭ್ಯವಿಲ್ಲ — ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಿ',
    offlineQueuedReply: 'ಆಫ್‌ಲೈನ್ ಡ್ರಾಫ್ಟ್‌ನಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ. ನೆಟ್‌ವರ್ಕ್ ಬಂದಾಗ ಸಿಂಕ್ ಆಗುತ್ತದೆ.',
    farewellReply: 'ಸರಿ, ಧ್ವನಿ ಸಹಾಯಕವನ್ನು ಮುಚ್ಚುತ್ತಿದ್ದೇನೆ. ಬೇಕಾದಾಗ ಮೈಕ್ ಒತ್ತಿ.',
    retryReply: 'ಕ್ಷಮಿಸಿ, ನೆಟ್‌ವರ್ಕ್ ನಿಧಾನವಾಗಿದೆ. ದಯವಿಟ್ಟು ಮತ್ತೊಮ್ಮೆ ಹೇಳಿ.',
    spokenBannerLabel: 'ಸಾಕ್ಷಿ ಉತ್ತರ',
    replayAudio: 'ಮತ್ತೆ ಕೇಳಿ',
    stopAudio: 'ನಿಲ್ಲಿಸಿ',
  },
  hi: {
    fabLabel: 'लाइव वॉइस असिस्टेंट शुरू करें',
    listeningTag: 'सुन रहा है',
    listeningHint: 'आराम से बोलें… बंद करने के लिए "बंद करो" कहें',
    thinkingTag: 'समझ रहा है',
    speakingTag: 'साक्षी',
    bargeInHint: 'बोलने के लिए टैप करें',
    stopLabel: 'लाइव सत्र बंद करें',
    typePlaceholder: 'कमांड या सवाल लिखें…',
    micFallbackHint: 'माइक उपलब्ध नहीं है — नीचे टाइप करें',
    offlineQueuedReply: 'ऑफ़लाइन ड्राफ्ट में सेव हो गया है। नेटवर्क आने पर सिंक हो जाएगा।',
    farewellReply: 'ठीक है, वॉइस असिस्टेंट बंद कर रही हूँ। जरूरत हो तो फिर माइक दबाएं।',
    retryReply: 'माफ़ कीजिए, नेटवर्क धीमा था। कृपया फिर से बोलें।',
    spokenBannerLabel: 'साक्षी का उत्तर',
    replayAudio: 'फिर सुनें',
    stopAudio: 'रोकें',
  },
  ta: {
    fabLabel: 'நேரடி குரல் உதவியாளரைத் தொடங்கு',
    listeningTag: 'கேட்கிறது',
    listeningHint: 'இயல்பாகப் பேசுங்கள்… முடிக்க "நிறுத்து" சொல்லுங்கள்',
    thinkingTag: 'பரிசீலிக்கிறது',
    speakingTag: 'சாக்ஷி',
    bargeInHint: 'பேச தட்டவும்',
    stopLabel: 'குரல் அமர்வை நிறுத்து',
    typePlaceholder: 'கட்டளை அல்லது கேள்வியைத் தட்டச்சு செய்க…',
    micFallbackHint: 'மைக் இல்லை — கீழே தட்டச்சு செய்க',
    offlineQueuedReply: 'ஆஃப்லைன் வரைவில் சேமிக்கப்பட்டது. இணைப்பு வந்ததும் ஒத்திசைக்கப்படும்.',
    farewellReply: 'சரி, குரல் உதவியாளரை மூடுகிறேன். தேவைப்படும்போது மைக்கைத் தட்டவும்.',
    retryReply: 'மன்னிக்கவும், சரியாகப் பெற முடியவில்லை. தயவுசெய்து மீண்டும் சொல்லுங்கள்.',
    spokenBannerLabel: 'சாக்ஷி பதில்',
    replayAudio: 'மீண்டும் கேள்',
    stopAudio: 'நிறுத்து',
  },
  te: {
    fabLabel: 'లైవ్ వాయిస్ అసిస్టెంట్ ప్రారంభించండి',
    listeningTag: 'వింటోంది',
    listeningHint: 'సహజంగా మాట్లాడండి… ఆపడానికి "ఆపు" చెప్పండి',
    thinkingTag: 'పరిశీలిస్తోంది',
    speakingTag: 'సాక్షి',
    bargeInHint: 'మాట్లాడటానికి ట్యాప్ చేయండి',
    stopLabel: 'లైవ్ సెషన్ ఆపండి',
    typePlaceholder: 'ఆదేశం లేదా ప్రశ్న టైప్ చేయండి…',
    micFallbackHint: 'మైక్ అందుబాటులో లేదు — క్రింద టైప్ చేయండి',
    offlineQueuedReply: 'ఆఫ్‌లైన్ డ్రాఫ్ట్‌లో సేవ్ చేయబడింది. నెట్‌వర్క్ వచ్చాక సింక్ అవుతుంది.',
    farewellReply: 'సరే, వాయిస్ అసిస్టెంట్ మూసివేస్తున్నాను. అవసరమైనప్పుడు మైక్ నొక్కండి.',
    retryReply: 'క్షమించండి, స్పష్టంగా వినబడలేదు. దయచేసి మళ్ళీ చెప్పండి.',
    spokenBannerLabel: 'సాక్షి సమాధానం',
    replayAudio: 'మళ్ళీ విను',
    stopAudio: 'ఆపు',
  },
  mr: {
    fabLabel: 'लाइव्ह व्हॉइस सहाय्यक सुरू करा',
    listeningTag: 'ऐकत आहे',
    listeningHint: 'सहज बोला… बंद करण्यासाठी "थांबवा" म्हणा',
    thinkingTag: 'तपासत आहे',
    speakingTag: 'साक्षी',
    bargeInHint: 'बोलण्यासाठी टॅप करा',
    stopLabel: 'लाइव्ह सत्र थांबवा',
    typePlaceholder: 'आदेश किंवा प्रश्न टाईप करा…',
    micFallbackHint: 'माइक उपलब्ध नाही — खाली टाईप करा',
    offlineQueuedReply: 'ऑफलाइन मसुद्यात जतन केले आहे. नेटवर्क आल्यावर सिंक होईल.',
    farewellReply: 'ठीक आहे, व्हॉइस सहाय्यक बंद करत आहे. गरज असल्यास पुन्हा माइक दाबा.',
    retryReply: 'माफ करा, स्पष्ट ऐकू आले नाही. कृपया पुन्हा बोला.',
    spokenBannerLabel: 'साक्षीचे उत्तर',
    replayAudio: 'पुन्हा ऐका',
    stopAudio: 'थांबवा',
  },
};

function screenToRoute(screen: ActiveScreen): string {
  if (screen === 'export') return '/reports';
  if (screen === 'missing_links') return '/missing-links';
  return `/${screen}`;
}

interface FloatingVoiceAssistantProps {
  db: LedgerDatabase;
  reconciliation: GlobalReconciliation;
  language: LanguageCode;
  activeScreen: ActiveScreen;
  isOnline: boolean;
  isModalOpen: boolean;
  spokenFeedback: { id: number; text: string; isSpeaking: boolean } | null;
  onReplayFeedback: () => void;
  onDismissFeedback: () => void;
  onEnqueueOfflineDraft: (
    draft: Omit<OfflinePendingDraft, 'id' | 'created_at' | 'status'>
  ) => void;
  onOfflineQueued?: (message: string) => void;
  onCommandResolved: (result: {
    raw: VoiceExtractionResponse;
    draft: ExtractedEventDraft;
    fromLiveAssistant: boolean;
  }) => { opensModal: boolean };
}

export const FloatingVoiceAssistant: React.FC<FloatingVoiceAssistantProps> = ({
  db,
  reconciliation,
  language,
  activeScreen,
  isOnline,
  isModalOpen,
  spokenFeedback,
  onReplayFeedback,
  onDismissFeedback,
  onEnqueueOfflineDraft,
  onOfflineQueued,
  onCommandResolved,
}) => {
  const copy = LIVE_COPY[language] || LIVE_COPY.en;
  const { isLocalDemoMode } = useLocalDemoMode();

  const [assistantState, setAssistantState] = useState<LiveAssistantState>('idle');
  const [caption, setCaption] = useState('');
  const [showInlineInput, setShowInlineInput] = useState(false);
  const [textCommand, setTextCommand] = useState('');
  const [waveLevels, setWaveLevels] = useState<number[]>(() => [0.35, 0.58, 0.42, 0.76, 0.48, 0.64, 0.36]);

  const sessionActiveRef = useRef(false);
  const captureHandleRef = useRef<DualCaptureSessionHandle | null>(null);
  const speechHandleRef = useRef<{ cancel: () => void } | null>(null);
  const resumeTimerRef = useRef<number | null>(null);
  const conversationHistoryRef = useRef<Array<{ role: 'user' | 'assistant'; text: string }>>([]);

  const languageRef = useRef(language);
  const activeScreenRef = useRef(activeScreen);
  const isOnlineRef = useRef(isOnline);
  const dbRef = useRef(db);
  const recRef = useRef(reconciliation);
  const copyRef = useRef(copy);
  const isModalOpenRef = useRef(isModalOpen);
  const prevLangRef = useRef(language);

  useEffect(() => {
    languageRef.current = language;
    copyRef.current = copy;
  }, [language, copy]);

  useEffect(() => {
    activeScreenRef.current = activeScreen;
  }, [activeScreen]);

  useEffect(() => {
    isOnlineRef.current = isOnline;
  }, [isOnline]);

  useEffect(() => {
    dbRef.current = db;
    recRef.current = reconciliation;
  }, [db, reconciliation]);

  useEffect(() => {
    isModalOpenRef.current = isModalOpen;
  }, [isModalOpen]);

  const clearResumeAndSpeech = useCallback(() => {
    if (resumeTimerRef.current) {
      window.clearTimeout(resumeTimerRef.current);
      resumeTimerRef.current = null;
    }
    if (speechHandleRef.current) {
      speechHandleRef.current.cancel();
      speechHandleRef.current = null;
    }
  }, []);

  const stopCapture = useCallback(() => {
    if (captureHandleRef.current) {
      captureHandleRef.current.abort();
      captureHandleRef.current = null;
    }
  }, []);

  const endLiveSession = useCallback(
    (stopSpeechToo = true) => {
      sessionActiveRef.current = false;
      stopCapture();
      clearResumeAndSpeech();
      if (stopSpeechToo) {
        stopBrowserSpeech();
      }
      setShowInlineInput(false);
      setTextCommand('');
      setCaption('');
      setAssistantState('idle');
    },
    [clearResumeAndSpeech, stopCapture]
  );

  useEffect(() => {
    return () => {
      endLiveSession(true);
    };
  }, [endLiveSession]);

  const startListeningRef = useRef<() => void>(() => {});

  // Dynamically rebind active listening locale when user switches language via Globe icon
  useEffect(() => {
    const langChanged = prevLangRef.current !== language;
    prevLangRef.current = language;
    if (langChanged && sessionActiveRef.current && captureHandleRef.current) {
      stopCapture();
      clearResumeAndSpeech();
      resumeTimerRef.current = window.setTimeout(() => {
        if (sessionActiveRef.current && !isModalOpenRef.current) {
          startListeningRef.current();
        }
      }, 100);
    }
  }, [language, stopCapture, clearResumeAndSpeech]);

  const speakAndResume = useCallback(
    (replyText: string, options?: { endAfterSpeech?: boolean }) => {
      const clean = replyText.trim();
      const shouldEndAfter = Boolean(options?.endAfterSpeech);
      clearResumeAndSpeech();

      if (!clean) {
        if (shouldEndAfter || !sessionActiveRef.current || isModalOpenRef.current) {
          endLiveSession(false);
        } else {
          resumeTimerRef.current = window.setTimeout(() => {
            if (sessionActiveRef.current && !isModalOpenRef.current) {
              startListeningRef.current();
            }
          }, VOICE_MIC_RESUME_DELAY_MS);
        }
        return;
      }

      setAssistantState('speaking');
      setCaption(clean);

      speechHandleRef.current = speakWithWatchdog(clean, languageRef.current, () => {
        speechHandleRef.current = null;
        if (shouldEndAfter || !sessionActiveRef.current || isModalOpenRef.current) {
          endLiveSession(false);
          return;
        }
        resumeTimerRef.current = window.setTimeout(() => {
          if (sessionActiveRef.current && !isModalOpenRef.current) {
            startListeningRef.current();
          }
        }, VOICE_MIC_RESUME_DELAY_MS);
      });
    },
    [clearResumeAndSpeech, endLiveSession]
  );

  const processCapturedTurn = useCallback(
    async (turn: CapturedVoiceTurn) => {
      if (!sessionActiveRef.current) return;
      stopCapture();

      if (turn.kind === 'empty') {
        if (sessionActiveRef.current && !isModalOpenRef.current) {
          startListeningRef.current();
        }
        return;
      }

      const textTrimmed = turn.kind === 'text' ? turn.transcript.trim() : '';
      const preflightStopText =
        textTrimmed || (turn.kind === 'audio' ? turn.interimTranscript.trim() : '');

      if (preflightStopText && isVoiceStopCommand(preflightStopText)) {
        speakAndResume(copyRef.current.farewellReply, { endAfterSpeech: true });
        return;
      }

      // Offline capture: enqueue in local storage without failing
      if (!isOnlineRef.current || (typeof navigator !== 'undefined' && !navigator.onLine)) {
        if (turn.kind === 'audio') {
          const audioBase64 = await blobToBase64(turn.audioBlob);
          onEnqueueOfflineDraft({
            kind: 'audio',
            audioBase64,
            mimeType: turn.mimeType,
            durationSeconds: 3,
            language: languageRef.current,
          });
        } else if (textTrimmed) {
          onEnqueueOfflineDraft({
            kind: 'text',
            transcript: textTrimmed,
            language: languageRef.current,
          });
        }
        onOfflineQueued?.(copyRef.current.offlineQueuedReply);
        speakAndResume(copyRef.current.offlineQueuedReply, { endAfterSpeech: true });
        return;
      }

      setAssistantState('thinking');
      setCaption(
        textTrimmed ||
          (turn.kind === 'audio' && turn.interimTranscript) ||
          copyRef.current.thinkingTag
      );

      try {
        const currentDb = dbRef.current;
        const currentRec = recRef.current;
        const hintForMemory =
          textTrimmed || (turn.kind === 'audio' ? turn.interimTranscript : '');
        const voiceIntentMemory = ledgerRepository.getTopVoiceIntentMemory(
          languageRef.current,
          hintForMemory || undefined,
          5
        );

        const flat = await sendLiveVoiceTurn({
          audioBlob: turn.kind === 'audio' ? turn.audioBlob : undefined,
          mimeType: turn.kind === 'audio' ? turn.mimeType : undefined,
          transcript: turn.kind === 'text' ? textTrimmed : undefined,
          interimTranscript: turn.kind === 'audio' ? turn.interimTranscript : undefined,
          language: languageRef.current,
          currentRoute: screenToRoute(activeScreenRef.current),
          db: currentDb,
          reconciliation: currentRec,
          conversationHistory: conversationHistoryRef.current.slice(-4),
          voiceIntentMemory,
        });

        if (!sessionActiveRef.current) return;

        const recognizedText = (flat.transcript || hintForMemory || '').trim();
        if (flat.intent === 'STOP_SESSION' || (recognizedText && isVoiceStopCommand(recognizedText))) {
          speakAndResume(flat.spoken_reply || copyRef.current.farewellReply, {
            endAfterSpeech: true,
          });
          return;
        }

        const { raw, draft } = flatLiveResponseToResolution(flat, languageRef.current);
        const replyText = (flat.spoken_reply || '').trim();

        if (recognizedText) {
          conversationHistoryRef.current = [
            ...conversationHistoryRef.current.slice(-4),
            { role: 'user', text: recognizedText },
            ...(replyText ? [{ role: 'assistant' as const, text: replyText }] : []),
          ];
        }

        const { opensModal } = onCommandResolved({
          raw,
          draft,
          fromLiveAssistant: true,
        });

        speakAndResume(replyText, { endAfterSpeech: opensModal });
      } catch (err) {
        if (!sessionActiveRef.current) return;
        const msg = err instanceof Error ? err.message : '';
        const looksOffline =
          !navigator.onLine ||
          msg.toLowerCase().includes('failed to fetch') ||
          msg.toLowerCase().includes('networkerror') ||
          msg.toLowerCase().includes('load failed');

        if (looksOffline) {
          if (turn.kind === 'audio') {
            const audioBase64 = await blobToBase64(turn.audioBlob);
            onEnqueueOfflineDraft({
              kind: 'audio',
              audioBase64,
              mimeType: turn.mimeType,
              durationSeconds: 3,
              language: languageRef.current,
            });
          } else if (textTrimmed) {
            onEnqueueOfflineDraft({
              kind: 'text',
              transcript: textTrimmed,
              language: languageRef.current,
            });
          }
          speakAndResume(copyRef.current.offlineQueuedReply, { endAfterSpeech: true });
          return;
        }

        // 8-second timeout or API hiccup: never freeze — speak polite retry & resume listening
        speakAndResume(copyRef.current.retryReply, { endAfterSpeech: false });
      }
    },
    [onCommandResolved, onEnqueueOfflineDraft, onOfflineQueued, speakAndResume, stopCapture]
  );

  const startListeningCycle = useCallback(() => {
    if (!sessionActiveRef.current) return;
    stopCapture();
    clearResumeAndSpeech();
    stopBrowserSpeech();

    setAssistantState('listening');
    setCaption(copyRef.current.listeningHint);

    captureHandleRef.current = createDualCaptureSession(languageRef.current, {
      onInterimTranscript: (interim) => {
        if (sessionActiveRef.current) {
          setCaption(interim);
        }
      },
      onVolumeLevels: (bars) => {
        if (sessionActiveRef.current) {
          setWaveLevels(bars);
        }
      },
      onCaptured: (turn) => {
        captureHandleRef.current = null;
        void processCapturedTurn(turn);
      },
      onMicUnavailable: () => {
        captureHandleRef.current = null;
        if (sessionActiveRef.current) {
          setCaption(copyRef.current.micFallbackHint);
          setShowInlineInput(true);
          setAssistantState('listening');
        }
      },
    });
  }, [clearResumeAndSpeech, processCapturedTurn, stopCapture]);

  useEffect(() => {
    startListeningRef.current = startListeningCycle;
  }, [startListeningCycle]);

  const handleActivateLiveAssistant = () => {
    onDismissFeedback();
    conversationHistoryRef.current = [];
    sessionActiveRef.current = true;
    setShowInlineInput(false);
    startListeningCycle();
  };

  const handleBargeInOrSend = () => {
    if (assistantState === 'speaking') {
      clearResumeAndSpeech();
      startListeningCycle();
      return;
    }
    if (assistantState === 'listening' && captureHandleRef.current) {
      captureHandleRef.current.finishNow();
    }
  };

  const handleInlineTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = textCommand.trim();
    if (!trimmed || assistantState === 'thinking') return;
    setTextCommand('');
    setShowInlineInput(false);
    sessionActiveRef.current = true;
    void processCapturedTurn({ kind: 'text', transcript: trimmed });
  };

  const isExpanded = assistantState !== 'idle';

  return (
    <>
      {/* Non-Modal Frosted Spoken Feedback Toast (only shown for Voice Studio triggers when Live Pill is idle) */}
      {spokenFeedback && !isExpanded && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-[150px] right-4 md:bottom-24 md:right-6 z-[9995] w-[calc(100vw-2rem)] max-w-sm glass-modal rounded-[20px] p-4 shadow-2xl border border-[#E8D2B5]/70 dark:border-[#E8D2B5]/35"
        >
          <div className="flex items-start gap-3">
            <div className="h-9 w-9 rounded-full bg-[#590907] text-[#E8D2B5] flex items-center justify-center shrink-0 shadow-md">
              <Volume2
                className={`h-4 w-4 ${spokenFeedback.isSpeaking ? 'animate-pulse' : ''}`}
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="micro-label text-[var(--ink-accent)]">
                  {copy.spokenBannerLabel}
                </span>
                <button
                  type="button"
                  onClick={onDismissFeedback}
                  aria-label="Dismiss"
                  className="rounded-full p-1 text-[var(--ink-secondary)] hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="mt-1 text-sm font-medium leading-snug text-[var(--ink-primary)]">
                {spokenFeedback.text}
              </p>
              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={onReplayFeedback}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#590907] px-3 py-1 text-[11px] font-semibold text-[#E8D2B5] hover:bg-[#3D0605] transition cursor-pointer"
                >
                  {spokenFeedback.isSpeaking ? (
                    <>
                      <VolumeX className="h-3 w-3" />
                      <span>{copy.stopAudio}</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-3 w-3" />
                      <span>{copy.replayAudio}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Persistent Viewport-Locked Live Inline Morphing Floating Voice Assistant (ZERO Popup Modal) */}
      <div
        className="no-print sakshi-voice-fab-fixed flex flex-col items-end"
        aria-live="polite"
      >
        {!isExpanded ? (
          <button
            type="button"
            id="btn-live-voice-fab"
            onClick={handleActivateLiveAssistant}
            aria-label={copy.fabLabel}
            title={copy.fabLabel}
            className="group relative h-[60px] w-[60px] rounded-full bg-[#590907] text-[#E8D2B5] border-2 border-[#E8D2B5]/85 shadow-[0_14px_34px_rgba(89,9,7,0.48),0_0_20px_rgba(232,210,181,0.28)] flex items-center justify-center transition-all duration-300 hover:scale-105 active:scale-95 cursor-pointer"
          >
            <span
              aria-hidden="true"
              className="voice-fab-halo pointer-events-none absolute inset-0 rounded-full border-2 border-[#E8D2B5]/70 bg-[#590907]/35"
            />
            <Mic className="relative z-10 h-6 w-6 text-[#E8D2B5] transition-transform group-hover:scale-110" />
          </button>
        ) : (
          <div
            role="region"
            aria-label="Live Voice Assistant"
            className={`relative overflow-hidden w-[min(calc(100vw-2rem),392px)] rounded-[28px] bg-[#590907]/94 backdrop-blur-[22px] text-[#E8D2B5] border-[1.5px] border-[#E8D2B5]/85 shadow-[0_18px_46px_rgba(45,4,3,0.56),0_0_24px_rgba(232,210,181,0.34)] transition-all duration-300 ${
              assistantState === 'thinking' ? 'voice-shimmer-track' : ''
            }`}
          >
            {isLocalDemoMode && (
              <div
                role="status"
                className="relative z-10 flex items-center gap-1.5 border-b border-[#E8D2B5]/20 bg-white/10 backdrop-blur-md px-3.5 py-1.5 text-[10px] font-semibold text-[#FAF2E6]/90"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#E8D2B5] shrink-0" />
                <span className="truncate">{LOCAL_DEMO_MODE_BANNER}</span>
              </div>
            )}
            <div className="relative z-10 flex items-center gap-3 px-3.5 py-2.5">
              {/* Left Animated Live State Indicator (Tap to Barge-In / Finish Utterance) */}
              <button
                type="button"
                onClick={handleBargeInOrSend}
                title={assistantState === 'speaking' ? copy.bargeInHint : copy.listeningTag}
                className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#E8D2B5]/16 border border-[#E8D2B5]/55 text-[#E8D2B5] hover:bg-[#E8D2B5]/25 transition cursor-pointer"
              >
                {assistantState === 'listening' && (
                  <div className="flex items-center justify-center gap-[2.5px] h-5" aria-hidden="true">
                    {waveLevels.slice(0, 5).map((lvl, idx) => (
                      <span
                        key={idx}
                        className="w-[3px] rounded-full bg-[#E8D2B5] animate-wave-bar transition-transform duration-100"
                        style={{
                          height: '20px',
                          transform: `scaleY(${lvl})`,
                          animationDelay: `${idx * 0.11}s`,
                        }}
                      />
                    ))}
                  </div>
                )}

                {assistantState === 'thinking' && (
                  <div className="relative flex h-7 w-7 items-center justify-center" aria-hidden="true">
                    <span className="voice-orbital-ring absolute inset-0 rounded-full border-2 border-[#E8D2B5]/25 border-t-[#E8D2B5] border-r-[#FAF2E6]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#E8D2B5] animate-pulse" />
                  </div>
                )}

                {assistantState === 'speaking' && (
                  <div className="flex items-center justify-center gap-[2.5px] h-5" aria-hidden="true">
                    {[0, 1, 2, 3, 4].map((idx) => (
                      <span
                        key={idx}
                        className="w-[3px] rounded-full bg-[#FAF2E6] voice-speak-bar"
                        style={{
                          height: idx === 2 ? '22px' : idx === 1 || idx === 3 ? '18px' : '13px',
                          animationDelay: `${idx * 0.12}s`,
                        }}
                      />
                    ))}
                  </div>
                )}
              </button>

              {/* Center Live Status Tag + Live Caption Strip */}
              <div
                onClick={assistantState === 'speaking' ? handleBargeInOrSend : undefined}
                className={`min-w-0 flex-1 ${assistantState === 'speaking' ? 'cursor-pointer' : ''}`}
              >
                <div className="flex items-center gap-2">
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#E8D2B5] animate-pulse shrink-0" />
                  <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#E8D2B5]/90 truncate">
                    {assistantState === 'listening'
                      ? copy.listeningTag
                      : assistantState === 'thinking'
                        ? copy.thinkingTag
                        : copy.speakingTag}
                  </span>
                  {assistantState === 'speaking' && (
                    <span className="text-[10px] text-[#E8D2B5]/65 truncate hidden sm:inline">
                      · {copy.bargeInHint}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs sm:text-[13px] font-medium leading-snug text-[#FAF2E6] line-clamp-2 break-words">
                  {caption || copy.listeningHint}
                </p>
              </div>

              {/* Compact Inline Keyboard Backup Toggle + Stop/Close X Button */}
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowInlineInput((prev) => !prev)}
                  aria-label="Toggle text input"
                  title="Type command"
                  className={`h-8 w-8 rounded-full flex items-center justify-center transition cursor-pointer ${
                    showInlineInput
                      ? 'bg-[#E8D2B5] text-[#590907]'
                      : 'text-[#E8D2B5]/80 hover:bg-[#E8D2B5]/18 hover:text-[#FAF2E6]'
                  }`}
                >
                  <Keyboard className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => endLiveSession(true)}
                  aria-label={copy.stopLabel}
                  title={copy.stopLabel}
                  className="h-9 w-9 rounded-full bg-[#E8D2B5]/18 border border-[#E8D2B5]/45 text-[#FAF2E6] flex items-center justify-center hover:bg-[#E8D2B5] hover:text-[#590907] transition cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Compact Inline Text-Input Backup Strip Inside the Same Pill (Zero Modal!) */}
            {showInlineInput && (
              <form
                onSubmit={handleInlineTextSubmit}
                className="relative z-10 flex items-center gap-1.5 border-t border-[#E8D2B5]/25 px-3 py-2 bg-black/20"
              >
                <input
                  type="text"
                  value={textCommand}
                  onChange={(e) => setTextCommand(e.target.value)}
                  disabled={assistantState === 'thinking'}
                  placeholder={copy.typePlaceholder}
                  className="flex-1 min-w-0 bg-transparent px-2 py-1 text-xs text-[#FAF2E6] placeholder:text-[#E8D2B5]/60 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!textCommand.trim() || assistantState === 'thinking'}
                  aria-label="Send"
                  className="h-7 w-7 rounded-full bg-[#E8D2B5] text-[#590907] flex items-center justify-center hover:bg-[#FAF2E6] disabled:opacity-40 transition cursor-pointer shrink-0"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </>
  );
};
