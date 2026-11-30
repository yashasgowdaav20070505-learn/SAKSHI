import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  CloudOff,
  Loader2,
  Mic,
  RefreshCw,
  Square,
  Trash2,
  Type as TypeIcon,
  Volume2,
} from 'lucide-react';
import type {
  ExtractedEventDraft,
  GlobalReconciliation,
  LanguageCode,
  LedgerDatabase,
  OfflinePendingDraft,
  VoiceExtractionResponse,
} from '../types/ledger';
import type { TranslationDictionary } from '../i18n/translations';
import { QUICK_SAMPLE_TRANSCRIPTS } from '../services/seedData';
import { blobToBase64, extractVoiceEventDraft } from '../services/api';
import { LOCAL_DEMO_MODE_BANNER, useLocalDemoMode } from '../services/localDemoParser';
import { findFuzzyEmployerMatch, findFuzzyWorksiteMatch } from '../services/fuzzyMatch';
import { buildAssistantLedgerSnapshot } from '../services/reconciliation';

interface VoiceStudioViewProps {
  db: LedgerDatabase;
  reconciliation: GlobalReconciliation;
  language: LanguageCode;
  t: TranslationDictionary;
  isOnline: boolean;
  offlineDrafts: OfflinePendingDraft[];
  isSyncingOffline: boolean;
  onDraftExtracted: (draft: ExtractedEventDraft, spokenReply?: string) => void;
  onNavigateOrFilter: (raw: VoiceExtractionResponse) => void;
  onQueryAccountAnswered: (raw: VoiceExtractionResponse) => void;
  onEnqueueOfflineDraft: (
    draft: Omit<OfflinePendingDraft, 'id' | 'created_at' | 'status'>
  ) => void;
  onRemoveOfflineDraft: (draftId: string) => void;
  onSyncAllOfflineDrafts: () => void;
  onSyncSingleOfflineDraft: (draft: OfflinePendingDraft) => void;
}

export const VoiceStudioView: React.FC<VoiceStudioViewProps> = ({
  db,
  reconciliation,
  language,
  t,
  isOnline,
  offlineDrafts,
  isSyncingOffline,
  onDraftExtracted,
  onNavigateOrFilter,
  onQueryAccountAnswered,
  onEnqueueOfflineDraft,
  onRemoveOfflineDraft,
  onSyncAllOfflineDrafts,
  onSyncSingleOfflineDraft,
}) => {
  const { isLocalDemoMode } = useLocalDemoMode();
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [levels, setLevels] = useState<number[]>(new Array(16).fill(0.18));
  const [textInput, setTextInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [queuedNotice, setQueuedNotice] = useState<string | null>(null);
  const [activeSampleId, setActiveSampleId] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const recordSecondsRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      stopAudioVisualization();
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((tr) => tr.stop());
      }
    };
  }, []);

  const stopAudioVisualization = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (timerRef.current) window.clearInterval(timerRef.current);
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      audioCtxRef.current.close().catch(() => {});
    }
    rafRef.current = null;
    timerRef.current = null;
    audioCtxRef.current = null;
    setLevels(new Array(16).fill(0.18));
  };

  const getContextPayload = () => ({
    existingEmployers: db.employers.map((e) => e.name),
    existingWorksites: db.worksites.map((w) => w.name),
    existingJobs: db.jobs.map((j) => ({
      title: j.title,
      employer: db.employers.find((e) => e.id === j.employer_id)?.name || '',
      worksite: db.worksites.find((w) => w.id === j.worksite_id)?.name || '',
    })),
  });

  const handleStartRecording = async () => {
    setErrorMsg(null);
    setQueuedNotice(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMsg(t.voice.micUnavailable);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : 'audio/mp4';

      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stopAudioVisualization();
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunksRef.current, { type: mimeType });
        if (blob.size < 100) {
          setErrorMsg('Recording was too short. Please try speaking for 2–3 seconds.');
          return;
        }
        await runExtraction({
          audioBlob: blob,
          mimeType,
          durationSeconds: Math.max(1, recordSecondsRef.current),
        });
      };

      // Live Web Audio API waveform analyser
      const AudioContextCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioContextCtor();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);

      const dataArr = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        analyser.getByteFrequencyData(dataArr);
        const bars: number[] = [];
        for (let i = 0; i < 16; i++) {
          const val = dataArr[i] / 255;
          bars.push(Math.max(0.16, Math.min(1, val * 1.35)));
        }
        setLevels(bars);
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();

      setRecordSeconds(0);
      recordSecondsRef.current = 0;
      timerRef.current = window.setInterval(() => {
        recordSecondsRef.current += 1;
        setRecordSeconds(recordSecondsRef.current);
      }, 1000);

      recorder.start();
      setIsRecording(true);
    } catch {
      setErrorMsg(t.voice.micUnavailable);
    }
  };

  const handleStopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const saveIntoOfflineQueue = async (opts: {
    audioBlob?: Blob;
    mimeType?: string;
    durationSeconds?: number;
    transcript?: string;
  }) => {
    if (opts.audioBlob) {
      const audioBase64 = await blobToBase64(opts.audioBlob);
      const audioSig = `${audioBase64.length}:${audioBase64.slice(0, 32)}:${audioBase64.slice(-32)}`;
      const fp = `audio|${language}|${audioSig}`;
      const isDuplicate = offlineDrafts.some((d) => d.fingerprint === fp);
      onEnqueueOfflineDraft({
        kind: 'audio',
        audioBase64,
        mimeType: opts.mimeType || 'audio/webm',
        durationSeconds: opts.durationSeconds || 1,
        language,
      });
      setQueuedNotice(
        isDuplicate
          ? 'This voice note is already saved in Pending Offline Drafts — duplicate prevented.'
          : 'Voice note saved locally to Pending Offline Drafts. It will sync sequentially once connected.'
      );
      return;
    }

    if (opts.transcript?.trim()) {
      const clean = opts.transcript.trim();
      const textSig = clean.toLowerCase().replace(/\s+/g, ' ');
      const fp = `text|${language}|${textSig}`;
      const isDuplicate = offlineDrafts.some((d) => d.fingerprint === fp);
      onEnqueueOfflineDraft({
        kind: 'text',
        transcript: clean,
        language,
      });
      setTextInput('');
      setQueuedNotice(
        isDuplicate
          ? 'This entry is already saved in Pending Offline Drafts — duplicate prevented.'
          : 'Entry saved locally to Pending Offline Drafts. It will sync sequentially once connected.'
      );
    }
  };

  const runExtraction = async (opts: {
    audioBlob?: Blob;
    mimeType?: string;
    durationSeconds?: number;
    transcript?: string;
    sampleId?: string;
  }) => {
    setErrorMsg(null);
    setQueuedNotice(null);

    // Offline-first capture: save directly into local Offline Pending Drafts queue
    if (!isOnline || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      await saveIntoOfflineQueue(opts);
      return;
    }

    setIsProcessing(true);
    if (opts.sampleId) setActiveSampleId(opts.sampleId);
    try {
      const ctx = getContextPayload();
      let audioBase64: string | undefined;
      if (opts.audioBlob) {
        audioBase64 = await blobToBase64(opts.audioBlob);
      }
      const { raw, draft } = await extractVoiceEventDraft({
        audioBase64,
        mimeType: opts.mimeType,
        transcript: opts.transcript,
        language,
        currentRoute: '/voice',
        existingEmployers: ctx.existingEmployers,
        existingWorksites: ctx.existingWorksites,
        existingJobs: ctx.existingJobs,
        ledgerSummary: buildAssistantLedgerSnapshot(db, reconciliation),
      });

      const spokenReply = raw.spoken_response || raw.ui_action?.spoken_reply;

      // Grounded single-pass account Q&A response
      if (raw.intent === 'query_account') {
        onQueryAccountAnswered(raw);
        return;
      }

      // Automatic navigation/filtering/highlighting when intent === "navigate_or_filter"
      if (raw.intent === 'navigate_or_filter') {
        onNavigateOrFilter(raw);
        return;
      }

      // Fuzzy Employer & Worksite matching against storage BEFORE opening Confirmation Modal
      const fuzzyMatch = findFuzzyEmployerMatch(draft.employer_name, db.employers);
      const worksiteFuzzyMatch = findFuzzyWorksiteMatch(
        draft.worksite_name,
        db.worksites,
        fuzzyMatch?.employer.id
      );
      onDraftExtracted(
        {
          ...draft,
          fuzzy_employer_match: fuzzyMatch,
          fuzzy_worksite_match: worksiteFuzzyMatch,
        },
        spokenReply
      );
      if (opts.transcript && !opts.sampleId) {
        setTextInput('');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to extract voice draft.';
      const looksLikeNetworkFailure =
        !navigator.onLine ||
        msg.toLowerCase().includes('failed to fetch') ||
        msg.toLowerCase().includes('networkerror') ||
        msg.toLowerCase().includes('load failed');

      if (looksLikeNetworkFailure) {
        await saveIntoOfflineQueue(opts);
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setIsProcessing(false);
      setActiveSampleId(null);
    }
  };

  const handleTextSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim() || isProcessing) return;
    await runExtraction({ transcript: textInput.trim() });
  };

  const handleSaveOfflineQueueExplicit = async () => {
    if (!textInput.trim()) return;
    setErrorMsg(null);
    await saveIntoOfflineQueue({ transcript: textInput.trim() });
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60)
      .toString()
      .padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <div className="space-y-6">
      {/* Header + Oversized Voice Studio Capture Deck */}
      <section className="glass-panel-elevated relative overflow-hidden rounded-[20px] p-5 md:p-8">
        <div
          aria-hidden="true"
          className="watermark-stroke pointer-events-none absolute -right-4 top-0 text-[88px] md:text-[148px] uppercase"
        >
          VOICE
        </div>

        <div className="relative z-10 max-w-2xl">
          <p className="micro-label text-[var(--ink-accent)]">{t.voice.mandatoryStepNote}</p>
          <h1 className="mt-1.5 font-display text-3xl md:text-5xl font-bold uppercase text-[var(--ink-primary)]">
            {t.voice.title}
          </h1>
          <p className="mt-2 text-sm text-[var(--ink-secondary)] leading-relaxed">
            {t.voice.subtitle}
          </p>
        </div>

        {isLocalDemoMode && (
          <div
            role="status"
            className="relative z-10 mt-4 inline-flex items-center gap-2 rounded-full border border-[var(--glass-border)] bg-white/45 dark:bg-white/10 backdrop-blur-md px-3.5 py-1.5 text-xs font-semibold text-[var(--ink-primary)] shadow-sm"
          >
            <span className="h-2 w-2 rounded-full bg-[#B45309] dark:bg-[#FBBF24] shrink-0" />
            <span>{LOCAL_DEMO_MODE_BANNER}</span>
          </div>
        )}

        {/* Live Microphone Stage */}
        <div className="relative z-10 mt-6 rounded-[18px] bg-[#590907] p-5 md:p-8 text-[#E8D2B5] border border-[#E8D2B5]/25 shadow-xl">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex flex-col items-center md:items-start text-center md:text-left">
              <p className="micro-label text-[#E8D2B5]/85">
                {isRecording
                  ? `REC · ${formatTimer(recordSeconds)}`
                  : isProcessing
                    ? 'GEMINI EXTRACTION'
                    : !isOnline
                      ? 'OFFLINE CAPTURE · SAVES LOCALLY'
                      : 'MEDIA RECORDER · EN / KN / HI / TA / TE / MR'}
              </p>
              <p className="mt-1.5 text-sm font-medium text-[#FAF2E6] max-w-md">
                {isProcessing
                  ? t.voice.processing
                  : isRecording
                    ? t.voice.recordingNow
                    : !isOnline
                      ? 'You are offline. Record your voice note safely — it will stay in Offline Pending Drafts until connectivity returns.'
                      : t.dashboard.speakingHint}
              </p>

              {/* Live Frequency Waveform */}
              <div
                className="mt-5 flex items-center gap-1.5 h-12"
                aria-label="Audio waveform visualizer"
              >
                {levels.map((lv, idx) => (
                  <span
                    key={idx}
                    className={`w-1.5 rounded-full bg-[#E8D2B5] transition-transform duration-75 ${
                      !isRecording && !isProcessing ? 'opacity-45' : 'opacity-100'
                    }`}
                    style={{
                      height: '44px',
                      transform: `scaleY(${isRecording ? lv : 0.22 + ((idx * 7) % 5) * 0.08})`,
                    }}
                  />
                ))}
              </div>
            </div>

            <div className="shrink-0">
              {!isRecording ? (
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={handleStartRecording}
                  className="min-h-[58px] flex items-center gap-3 rounded-full bg-[#E8D2B5] px-6 sm:px-7 py-3.5 text-sm font-bold text-[#590907] shadow-lg transition hover:bg-[#FAF2E6] active:scale-[0.98] disabled:opacity-55 cursor-pointer whitespace-nowrap"
                >
                  {isProcessing ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <Mic className="h-5 w-5" />
                  )}
                  <span>
                    {isProcessing
                      ? t.voice.processing
                      : !isOnline
                        ? 'Record Offline Draft'
                        : t.voice.startRecording}
                  </span>
                  {!isProcessing && <ArrowRight className="h-4 w-4" />}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStopRecording}
                  className="min-h-[58px] flex items-center gap-3 rounded-full bg-[#FAF2E6] px-6 sm:px-7 py-3.5 text-sm font-bold text-[#991B1B] shadow-lg transition hover:bg-white active:scale-[0.98] cursor-pointer whitespace-nowrap"
                >
                  <Square className="h-4 w-4 fill-current" />
                  <span>{t.voice.stopRecording}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {queuedNotice && (
          <div
            role="status"
            className="relative z-10 mt-4 flex items-start gap-2.5 rounded-[14px] border border-[#2D5A27]/35 bg-[#2D5A27]/12 px-4 py-3 text-xs font-semibold text-[var(--status-olive)]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{queuedNotice}</span>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="relative z-10 mt-4 flex items-start gap-2.5 rounded-[14px] border border-[#991B1B]/40 bg-[#991B1B]/12 px-4 py-3 text-xs font-medium text-[var(--status-crimson)]"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}
      </section>

      {/* Offline Pending Drafts Queue Panel (Visible whenever drafts are queued OR offline) */}
      {(offlineDrafts.length > 0 || !isOnline) && (
        <section className="glass-panel-elevated rounded-[20px] p-5 md:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--divider-color)] pb-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#590907] text-[#E8D2B5]">
                <CloudOff className="h-4 w-4" />
              </div>
              <div>
                <p className="micro-label text-[var(--ink-accent)]">
                  LOCAL STORAGE &amp; INDEXEDDB QUEUE
                </p>
                <h2 className="font-display text-2xl uppercase tracking-wide text-[var(--ink-primary)]">
                  Pending Offline Drafts ({offlineDrafts.length})
                </h2>
                <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                  {isOnline
                    ? 'Connectivity restored. Drafts process sequentially through extraction and confirmation with duplicate prevention.'
                    : 'Drafts recorded offline stay safe on your device and will sync automatically when connectivity returns.'}
                </p>
              </div>
            </div>

            {offlineDrafts.length > 0 && (
              <button
                type="button"
                disabled={!isOnline || isSyncingOffline || isProcessing}
                onClick={onSyncAllOfflineDrafts}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full bg-[#590907] px-5 py-2 text-xs font-semibold text-[#E8D2B5] shadow-md transition hover:bg-[#3D0605] disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
              >
                {isSyncingOffline ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                <span>{isSyncingOffline ? 'Syncing…' : 'Sync Now →'}</span>
              </button>
            )}
          </div>

          {offlineDrafts.length === 0 ? (
            <p className="text-xs text-[var(--ink-secondary)]">
              No offline drafts queued yet. Record a voice note or submit a text entry below while
              offline to save it locally.
            </p>
          ) : (
            <div className="space-y-2.5">
              {offlineDrafts.map((item, idx) => (
                <div
                  key={item.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-[16px] border border-[var(--glass-border)] bg-white/40 dark:bg-white/5 p-3.5"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#590907]/15 text-[11px] font-mono-num font-bold text-[var(--ink-accent)]">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--ink-secondary)]">
                        <span className="font-bold uppercase text-[var(--ink-accent)]">
                          {item.kind === 'audio'
                            ? `Voice Recording (${item.durationSeconds || 1}s)`
                            : 'Text Note'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num">
                          {new Date(item.created_at).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="uppercase font-semibold">{item.language}</span>
                      </div>
                      <p className="mt-1 text-sm font-medium text-[var(--ink-primary)] break-words">
                        {item.kind === 'text'
                          ? `“${item.transcript}”`
                          : 'Saved audio clip ready for multilingual transcription & extraction'}
                      </p>
                      {item.error_message && (
                        <p className="mt-1 text-[11px] font-medium text-[var(--status-crimson)]">
                          {item.error_message}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    <button
                      type="button"
                      disabled={!isOnline || isSyncingOffline || item.status === 'syncing'}
                      onClick={() => onSyncSingleOfflineDraft(item)}
                      className="min-h-[36px] inline-flex items-center gap-1.5 rounded-full bg-[#590907] px-3.5 py-1 text-xs font-semibold text-[#E8D2B5] hover:bg-[#3D0605] disabled:opacity-45 cursor-pointer whitespace-nowrap"
                    >
                      {item.status === 'syncing' ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : null}
                      <span>{item.status === 'syncing' ? 'Extracting…' : 'Sync →'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={item.status === 'syncing'}
                      onClick={() => onRemoveOfflineDraft(item.id)}
                      className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-full border border-[#991B1B]/30 text-[var(--status-crimson)] hover:bg-[#991B1B]/12 cursor-pointer"
                      aria-label="Delete queued draft"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Two-Column Split: Text Fallback + Quick Multilingual Sample Transcripts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Text Input Fallback */}
        <section className="lg:col-span-5 glass-panel rounded-[20px] p-5 md:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-[var(--ink-accent)]">
              <TypeIcon className="h-4 w-4" />
              <h2 className="font-display text-xl uppercase tracking-wide text-[var(--ink-primary)]">
                {t.voice.textFallbackTitle}
              </h2>
            </div>

            <form onSubmit={handleTextSubmit} className="mt-4 space-y-3">
              <textarea
                rows={5}
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder={t.voice.textFallbackPlaceholder}
                className="w-full rounded-[14px] border border-[#590907]/25 bg-white/75 dark:bg-[#1B0908]/75 dark:border-[#E8D2B5]/25 p-4 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/65 focus:border-[#590907] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!textInput.trim() || isProcessing}
                className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-full bg-[#590907] px-6 py-3 text-sm font-semibold text-[#E8D2B5] shadow-md transition hover:bg-[#3D0605] disabled:opacity-45 cursor-pointer"
              >
                {isProcessing && !activeSampleId ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : null}
                <span>{!isOnline ? 'Save to Offline Drafts' : t.voice.extractButton}</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              {isOnline && (
                <button
                  type="button"
                  disabled={!textInput.trim() || isProcessing}
                  onClick={handleSaveOfflineQueueExplicit}
                  className="w-full min-h-[40px] flex items-center justify-center gap-1.5 rounded-full border border-[#590907]/30 bg-white/40 dark:bg-white/10 dark:border-[#E8D2B5]/25 px-4 py-2 text-xs font-semibold text-[var(--ink-primary)] hover:bg-white/65 disabled:opacity-40 cursor-pointer"
                >
                  <CloudOff className="h-3.5 w-3.5 text-[var(--ink-accent)]" />
                  <span>Queue for Later Sync</span>
                </button>
              )}
            </form>
          </div>

          <p className="mt-4 text-xs text-[var(--ink-secondary)] border-t border-[var(--divider-color)] pt-3">
            {t.voice.mandatoryStepNote}
          </p>
        </section>

        {/* 4 Quick-Test Multilingual Sample Voice Transcripts */}
        <section className="lg:col-span-7 glass-panel rounded-[20px] p-5 md:p-6">
          <div className="flex items-center gap-2">
            <Volume2 className="h-4 w-4 text-[var(--ink-accent)]" />
            <h2 className="font-display text-xl uppercase tracking-wide text-[var(--ink-primary)]">
              {t.voice.quickSamplesTitle}
            </h2>
          </div>
          <p className="mt-1 text-xs text-[var(--ink-secondary)]">{t.voice.quickSamplesHint}</p>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {QUICK_SAMPLE_TRANSCRIPTS.map((sample) => {
              const loadingThis = isProcessing && activeSampleId === sample.id;
              return (
                <button
                  key={sample.id}
                  type="button"
                  disabled={isProcessing}
                  onClick={() => {
                    setTextInput(sample.transcript);
                    runExtraction({ transcript: sample.transcript, sampleId: sample.id });
                  }}
                  className="text-left rounded-[16px] border border-[var(--glass-border)] bg-white/40 dark:bg-white/5 p-4 transition hover:bg-white/65 dark:hover:bg-white/10 active:scale-[0.99] disabled:opacity-60 flex flex-col justify-between gap-3 cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="micro-label text-[var(--ink-accent)]">{sample.label}</span>
                      <span className="font-mono-num text-[11px] font-bold text-[var(--ink-secondary)]">
                        {sample.languageTag}
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-medium text-[var(--ink-primary)] leading-snug break-words">
                      “{sample.transcript}”
                    </p>
                    <p className="mt-1.5 text-xs text-[var(--ink-secondary)]">
                      {sample.translationHint}
                    </p>
                  </div>

                  <div className="flex items-center justify-end gap-1.5 text-xs font-semibold text-[var(--ink-accent)]">
                    {loadingThis ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>{t.voice.processing}</span>
                      </>
                    ) : (
                      <>
                        <span>{!isOnline ? 'Queue Offline' : t.voice.extractButton}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
