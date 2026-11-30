import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Loader2,
  Mic,
  Send,
  ShieldCheck,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { GlobalReconciliation, LanguageCode, LedgerDatabase } from '../types/ledger';
import type { TranslationDictionary } from '../i18n/translations';
import { buildAssistantLedgerSnapshot } from '../services/reconciliation';
import { askMemoryAssistant, blobToBase64, synthesizeSpeech } from '../services/api';
import { LOCAL_DEMO_MODE_BANNER, useLocalDemoMode } from '../services/localDemoParser';
import {
  findVoiceForLanguage,
  LANG_BCP47,
  sanitizeTextForSpeech,
} from '../services/speech';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

interface AssistantViewProps {
  db: LedgerDatabase;
  reconciliation: GlobalReconciliation;
  language: LanguageCode;
  t: TranslationDictionary;
  routedQuery?: { id: number; text: string } | null;
  onRoutedQueryConsumed?: () => void;
}

export const AssistantView: React.FC<AssistantViewProps> = ({
  db,
  reconciliation,
  language,
  t,
  routedQuery,
  onRoutedQueryConsumed,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'msg_welcome',
      role: 'assistant',
      text: t.assistant.greeting,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const { isLocalDemoMode } = useLocalDemoMode();

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);

  const confirmedSummaryCounts = useMemo(() => {
    const workCount = db.work_events.filter(
      (w) => w.status === 'confirmed' && !w.superseded_by_id
    ).length;
    const payCount = db.payments.filter(
      (p) => p.status === 'confirmed' && !p.superseded_by_id
    ).length;
    const advCount = db.advances.filter(
      (a) => a.status === 'confirmed' && !a.superseded_by_id
    ).length;
    const dedCount = db.deductions.filter(
      (d) => d.status === 'confirmed' && !d.superseded_by_id
    ).length;
    const promCount = db.promises.filter((pr) => pr.status === 'confirmed').length;
    return {
      total: workCount + payCount + advCount + dedCount + promCount,
      employers: db.employers.length,
    };
  }, [db]);

  // Preload browser speechSynthesis voices & clean up speech on unmount
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    const loadVoices = () => {
      voicesRef.current = synth.getVoices();
    };
    loadVoices();
    synth.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      synth.removeEventListener?.('voiceschanged', loadVoices);
      synth.cancel();
      audioElRef.current?.pause();
    };
  }, []);

  // Live timer while recording voice question
  useEffect(() => {
    if (!isRecording) {
      setRecordingSeconds(0);
      return;
    }
    const timer = window.setInterval(() => {
      setRecordingSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRecording]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  useEffect(() => {
    // Update greeting text if still only the initial message when language changes
    setMessages((prev) =>
      prev.length === 1 && prev[0].id === 'msg_welcome'
        ? [{ ...prev[0], text: t.assistant.greeting }]
        : prev
    );
  }, [t.assistant.greeting]);

  const consumedQueryIdRef = useRef<number | null>(null);
  useEffect(() => {
    if (routedQuery && routedQuery.text.trim() && consumedQueryIdRef.current !== routedQuery.id) {
      consumedQueryIdRef.current = routedQuery.id;
      onRoutedQueryConsumed?.();
      sendQuery({ question: routedQuery.text.trim() });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routedQuery]);

  const stopAnyPlayback = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current = null;
    }
    setPlayingId(null);
  };

  const sendQuery = async (opts: { question?: string; audioBlob?: Blob; mimeType?: string }) => {
    setErrorMsg(null);
    setIsLoading(true);
    const timeLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    try {
      const snapshot = buildAssistantLedgerSnapshot(db, reconciliation);
      const historyPayload = messages
        .filter((m) => m.id !== 'msg_welcome')
        .map((m) => ({ role: m.role, text: m.text }));

      let audioBase64: string | undefined;
      if (opts.audioBlob) {
        audioBase64 = await blobToBase64(opts.audioBlob);
      }

      if (opts.question) {
        setMessages((prev) => [
          ...prev,
          { id: `u_${Date.now()}`, role: 'user', text: opts.question!, timestamp: timeLabel },
        ]);
      }

      const result = await askMemoryAssistant({
        question: opts.question,
        audioBase64,
        mimeType: opts.mimeType,
        language,
        ledgerSummary: snapshot,
        history: historyPayload,
      });

      setMessages((prev) => {
        const next = [...prev];
        if (!opts.question && result.question) {
          next.push({
            id: `u_${Date.now()}`,
            role: 'user',
            text: result.question,
            timestamp: timeLabel,
          });
        }
        next.push({
          id: `a_${Date.now() + 1}`,
          role: 'assistant',
          text: result.answer,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        });
        return next;
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach assistant.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = input.trim();
    if (!q || isLoading) return;
    setInput('');
    await sendQuery({ question: q });
  };

  const handleVoiceToggle = async () => {
    setErrorMsg(null);
    stopAnyPlayback();

    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMsg(t.voice.micUnavailable);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : 'audio/ogg';
      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunksRef.current, { type: mimeType });
        if (blob.size > 100) {
          await sendQuery({ audioBlob: blob, mimeType });
        }
      };

      recorder.start();
      setIsRecording(true);
    } catch {
      setErrorMsg(t.voice.micUnavailable);
    }
  };

  const handlePlayTTS = async (msg: ChatMessage) => {
    setErrorMsg(null);
    if (playingId === msg.id) {
      stopAnyPlayback();
      return;
    }

    stopAnyPlayback();
    setPlayingId(msg.id);

    const spokenText = sanitizeTextForSpeech(msg.text, language);

    // Primary: Browser Web Speech API (window.speechSynthesis) for immediate offline-capable readout
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        const synth = window.speechSynthesis;
        synth.cancel();
        const utterance = new SpeechSynthesisUtterance(spokenText);
        utterance.lang = LANG_BCP47[language];
        utterance.rate = 0.94;
        utterance.pitch = 1;

        const voices = voicesRef.current.length ? voicesRef.current : synth.getVoices();
        const matchedVoice = findVoiceForLanguage(voices, language);
        if (matchedVoice) {
          utterance.voice = matchedVoice;
        }

        utterance.onend = () => {
          setPlayingId((curr) => (curr === msg.id ? null : curr));
        };
        utterance.onerror = () => {
          setPlayingId((curr) => (curr === msg.id ? null : curr));
        };

        synth.speak(utterance);
        return;
      } catch {
        // Fall through to server audio fallback below if speechSynthesis throws
      }
    }

    // Fallback when browser speechSynthesis is unavailable
    try {
      const { audioBase64, mimeType } = await synthesizeSpeech(spokenText, language);
      const audio = new Audio(`data:${mimeType};base64,${audioBase64}`);
      audioElRef.current = audio;
      audio.onended = () => setPlayingId(null);
      audio.onerror = () => setPlayingId(null);
      await audio.play();
    } catch (err) {
      setPlayingId(null);
      setErrorMsg(err instanceof Error ? err.message : 'Unable to play audio readout.');
    }
  };

  const formatTimer = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${mins}:${rem.toString().padStart(2, '0')}`;
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <section className="glass-panel-elevated rounded-[20px] p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="micro-label text-[var(--ink-accent)]">{t.assistant.groundedNote}</p>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#590907]/25 bg-[#E8D2B5]/45 dark:bg-[#E8D2B5]/15 dark:border-[#E8D2B5]/30 px-3 py-1 text-[11px] font-semibold text-[var(--ink-primary)]">
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--ink-accent)]" />
            <span>
              {confirmedSummaryCounts.total} confirmed records · {confirmedSummaryCounts.employers}{' '}
              employers
            </span>
          </span>
        </div>

        <h1 className="mt-1.5 font-display text-3xl md:text-4xl font-bold uppercase text-[var(--ink-primary)]">
          {t.assistant.title}
        </h1>
        <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">{t.assistant.subtitle}</p>

        {isLocalDemoMode && (
          <div
            role="status"
            className="mt-3 inline-flex items-center gap-2 rounded-full border border-[var(--glass-border)] bg-white/45 dark:bg-white/10 backdrop-blur-md px-3.5 py-1.5 text-xs font-semibold text-[var(--ink-primary)] shadow-sm"
          >
            <span className="h-2 w-2 rounded-full bg-[#B45309] dark:bg-[#FBBF24] shrink-0" />
            <span>{LOCAL_DEMO_MODE_BANNER}</span>
          </div>
        )}

        {/* Quick Question Buttons */}
        <div className="mt-4 flex flex-wrap gap-2">
          {t.assistant.quickQuestions.map((q) => (
            <button
              key={q}
              type="button"
              disabled={isLoading || isRecording}
              onClick={() => sendQuery({ question: q })}
              className="min-h-[38px] flex items-center gap-1.5 rounded-full border border-[#590907]/30 bg-[#E8D2B5]/38 backdrop-blur-md dark:bg-white/10 dark:border-[#E8D2B5]/28 px-3.5 py-1.5 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[#E8D2B5]/62 dark:hover:bg-white/18 transition cursor-pointer disabled:opacity-50"
            >
              <span>{q}</span>
              <ArrowRight className="h-3 w-3 text-[var(--ink-accent)] shrink-0" />
            </button>
          ))}
        </div>
      </section>

      {/* Chat Transcript Container */}
      <section className="glass-panel rounded-[20px] p-5 md:p-6 flex flex-col min-h-[440px] max-h-[64vh]">
        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            const isPlaying = playingId === msg.id;
            return (
              <div
                key={msg.id}
                className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[86%] rounded-[18px] px-4 py-3.5 text-sm leading-relaxed backdrop-blur-[18px] saturate-[140%] transition ${
                    isUser
                      ? 'bg-[#590907]/92 text-[#E8D2B5] border border-[#E8D2B5]/40 shadow-[inset_0_1px_0_rgba(232,210,181,0.34),0_12px_28px_rgba(89,9,7,0.22)]'
                      : 'bg-[#E8D2B5]/64 dark:bg-[#E8D2B5]/88 text-[#1C1917] border border-[#E8D2B5]/85 shadow-[inset_0_1px_0_rgba(255,255,255,0.58),0_12px_28px_rgba(89,9,7,0.12)]'
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between gap-3">
                    <span
                      className={`text-[10px] font-bold uppercase tracking-[0.14em] ${
                        isUser ? 'text-[#E8D2B5]/80' : 'text-[#590907]'
                      }`}
                    >
                      {isUser ? t.graph.workerNode : t.appName}
                    </span>
                    <span
                      className={`font-mono-num text-[10px] ${
                        isUser ? 'text-[#E8D2B5]/75' : 'text-[#1C1917]/65'
                      }`}
                    >
                      {msg.timestamp}
                    </span>
                  </div>

                  <p className="whitespace-pre-line font-normal">{msg.text}</p>

                  {!isUser && (
                    <div className="mt-2.5 flex items-center justify-end border-t border-[#590907]/15 pt-2">
                      <button
                        type="button"
                        onClick={() => handlePlayTTS(msg)}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition cursor-pointer ${
                          isPlaying
                            ? 'bg-[#590907] text-[#E8D2B5]'
                            : 'bg-[#590907]/12 text-[#590907] hover:bg-[#590907]/22'
                        }`}
                        aria-label={isPlaying ? t.assistant.playing : t.assistant.listen}
                      >
                        {isPlaying ? (
                          <VolumeX className="h-3.5 w-3.5" />
                        ) : (
                          <Volume2 className="h-3.5 w-3.5" />
                        )}
                        <span>{isPlaying ? t.assistant.playing : t.assistant.listen}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {isLoading && (
            <div className="flex justify-start">
              <div className="flex items-center gap-2 rounded-[16px] border border-[#E8D2B5]/75 bg-[#E8D2B5]/58 dark:bg-[#E8D2B5]/84 backdrop-blur-[18px] px-4 py-3 text-xs font-semibold text-[#1C1917] shadow-[inset_0_1px_0_rgba(255,255,255,0.5)]">
                <Loader2 className="h-4 w-4 animate-spin text-[#590907]" />
                <span>{t.assistant.thinking}</span>
              </div>
            </div>
          )}
          <div ref={scrollEndRef} />
        </div>

        {isRecording && (
          <div className="mt-3 flex items-center justify-between gap-3 rounded-[14px] border border-[#590907]/40 bg-[#590907]/90 px-4 py-2.5 text-xs font-semibold text-[#E8D2B5] backdrop-blur-md">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#E8D2B5] animate-pulse" />
              <span>{t.voice.recordingNow}</span>
            </div>
            <span className="font-mono-num">{formatTimer(recordingSeconds)}</span>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="mt-3 flex items-center gap-2 rounded-[12px] border border-[#991B1B]/35 bg-[#991B1B]/12 px-3.5 py-2.5 text-xs text-[var(--status-crimson)]"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Composer Bar */}
        <form
          onSubmit={handleSubmit}
          className="mt-4 flex items-center gap-2 border-t border-[var(--divider-color)] pt-4"
        >
          <button
            type="button"
            disabled={isLoading}
            onClick={handleVoiceToggle}
            className={`min-h-[46px] min-w-[46px] flex items-center justify-center rounded-full transition cursor-pointer shrink-0 shadow-[0_8px_20px_rgba(89,9,7,0.22)] ${
              isRecording
                ? 'bg-[#991B1B] text-[#E8D2B5] ring-2 ring-[#E8D2B5]/60'
                : 'bg-[#590907] text-[#E8D2B5] hover:bg-[#3D0605]'
            }`}
            aria-label={isRecording ? t.assistant.stopVoiceAsk : t.assistant.voiceAsk}
            title={isRecording ? t.assistant.stopVoiceAsk : t.assistant.voiceAsk}
          >
            {isRecording ? <Square className="h-4 w-4 fill-current" /> : <Mic className="h-4 w-4" />}
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isRecording}
            placeholder={t.assistant.placeholder}
            className="flex-1 min-h-[46px] rounded-full border border-[#590907]/28 bg-[#E8D2B5]/35 backdrop-blur-md dark:bg-[#1B0908]/75 dark:border-[#E8D2B5]/30 px-4 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/65 focus:border-[#590907] focus:outline-none disabled:opacity-60"
          />

          <button
            type="submit"
            disabled={!input.trim() || isLoading || isRecording}
            className="min-h-[46px] flex items-center gap-1.5 rounded-full bg-[#590907] px-5 text-xs font-semibold text-[#E8D2B5] hover:bg-[#3D0605] disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{t.assistant.send}</span>
          </button>
        </form>
      </section>
    </div>
  );
};
