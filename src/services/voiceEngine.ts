import type {
  ExtractedEventDraft,
  GlobalReconciliation,
  LanguageCode,
  LedgerDatabase,
  LedgerEventType,
  RateUnit,
  VoiceExtractionResponse,
  VoiceFilterPreset,
  VoiceIntent,
  VoiceIntentMemoryItem,
} from '../types/ledger';
import { blobToBase64 } from './api';
import {
  ensureAiAvailabilityChecked,
  isLocalDemoModeActive,
  markLocalDemoMode,
  parseLocalDemoLiveTurn,
} from './localDemoParser';
import { findVoiceForLanguage, LANG_BCP47, sanitizeTextForSpeech } from './speech';
import { ledgerRepository } from './storage';

const VOICE_LANGUAGE_NAMES: Record<LanguageCode, string> = {
  en: 'English',
  kn: 'Kannada (ಕನ್ನಡ)',
  hi: 'Hindi (हिन्दी)',
  ta: 'Tamil (தமிழ்)',
  te: 'Telugu (తెలుగు)',
  mr: 'Marathi (मराठी)',
};

const VOICE_STOP_PHRASE_PATTERN =
  /^(?:stop|end|close|exit|bye|goodbye|cancel|that'?s\s+all|stop\s+listening|end\s+session|ನಿಲ್ಲಿಸು|ನಿಲ್ಲಿಸಿ|ಸಾಕು|ಬಂದ್\s*ಮಾಡು|ಬಂದ್\s*ಮಾಡಿ|ಮುಗಿಸು|ಮುಚ್ಚಿ|रुको|बंद\s*करो|बस|खत्म\s*करो|अलविदा|நிறுத்து|போதும்|மூடு|ఆపు|చాలు|మూసివేయి|थांब|थांबवा|बंद\s*कर|बंद\s*करा|पुरे)[\s.!?।]*$/i;

export function isVoiceStopCommand(text: string): boolean {
  const clean = text.trim();
  if (!clean || clean.length > 40) return false;
  return VOICE_STOP_PHRASE_PATTERN.test(clean);
}

export interface SerializedWorkerVoiceContext {
  referenceDate: string;
  workerProfile: {
    name: string;
    phone: string;
    emergencyContact: { name: string; phone: string };
    trade: string;
    city: string;
    language: LanguageCode;
  };
  deterministicTotals: {
    totalWorkdays: number;
    totalJobs: number;
    totalExpectedWages: number;
    totalPaymentsReceived: number;
    totalAdvances: number;
    totalDeductions: number;
    calculatedPendingBalance: number;
  };
  employerBreakdown: Array<{
    employer: string;
    daysWorked: number;
    agreedRates: string[];
    expectedWages: number;
    amountPaid: number;
    advanceTaken: number;
    deductions: number;
    pendingBalance: number;
    status: string;
    promises: Array<{
      amount: number;
      promisedDate: string;
      dueDate: string | null;
      fulfilled: boolean;
      jobTitle: string;
    }>;
  }>;
  jobBreakdown: Array<{
    employer: string;
    jobTitle: string;
    worksite: string;
    daysWorked: number;
    agreedRate: string;
    amountPaid: number;
    advanceTaken: number;
    deductions: number;
    pendingBalance: number;
    status: string;
  }>;
  missingLinksAndAlerts: Array<{
    rule: string;
    severity: string;
    employer: string;
    jobTitle: string;
    workdaysCount?: number;
    amount?: number;
    expectedDate?: string | null;
    daysOverdue?: number;
    isOverdue?: boolean;
    summary?: string;
  }>;
  recentActivityRecords: Array<{
    date: string;
    type: 'work' | 'payment' | 'advance' | 'deduction' | 'promise' | 'agreement';
    employer: string;
    job: string;
    summary: string;
  }>;
}

/**
 * Serializes the logged-in worker's complete profile, deterministic totals,
 * employer/job breakdown, missing links & alerts, and recent 10 confirmed activity records.
 */
export function serializeWorkerVoiceContext(
  db: LedgerDatabase,
  rec: GlobalReconciliation,
  language: LanguageCode
): SerializedWorkerVoiceContext {
  const profile = db.profiles[0];
  const employerNameById = new Map(db.employers.map((e) => [e.id, e.name]));
  const jobTitleById = new Map(db.jobs.map((j) => [j.id, j.title]));

  const employerBreakdown = rec.employers.map((er) => {
    const employerJobs = rec.jobs.filter((jr) => jr.employer.id === er.employer.id);
    const agreedRates = Array.from(
      new Set(
        employerJobs
          .filter((jr) => jr.activeAgreement)
          .map((jr) => `₹${jr.activeAgreement!.rate_amount} (${jr.activeAgreement!.rate_unit})`)
      )
    );
    const promises = db.promises
      .filter((pr) => pr.status === 'confirmed' && pr.employer_id === er.employer.id)
      .map((pr) => ({
        amount: pr.promised_amount,
        promisedDate: pr.promised_date,
        dueDate: pr.expected_date ?? pr.due_date ?? null,
        fulfilled: pr.fulfilled,
        jobTitle: pr.job_id ? jobTitleById.get(pr.job_id) || 'General Work' : 'General Work',
      }));

    return {
      employer: er.employer.name,
      daysWorked: er.totalWorkdays,
      agreedRates,
      expectedWages: er.totalExpectedWage,
      amountPaid: er.totalPayments,
      advanceTaken: er.totalAdvances,
      deductions: er.totalDeductions,
      pendingBalance: er.calculatedRecordedBalance,
      status: er.statusLabel,
      promises,
    };
  });

  const jobBreakdown = rec.jobs.map((jr) => ({
    employer: jr.employer.name,
    jobTitle: jr.job.title,
    worksite: jr.worksite?.name || '',
    daysWorked: jr.confirmedWorkdays,
    agreedRate: jr.activeAgreement
      ? `₹${jr.activeAgreement.rate_amount} (${jr.activeAgreement.rate_unit})`
      : 'MISSING WAGE INFORMATION',
    amountPaid: jr.totalPayments,
    advanceTaken: jr.totalAdvances,
    deductions: jr.totalDeductions,
    pendingBalance: jr.calculatedRecordedBalance,
    status: jr.statusLabel,
  }));

  const missingLinksAndAlerts = rec.missingLinks.map((m) => ({
    rule: m.type,
    severity: m.severity,
    employer: m.employer_name,
    jobTitle: m.job_title || 'Unlinked',
    workdaysCount: m.workdays_count,
    amount: m.amount,
    expectedDate: m.expected_date ?? null,
    daysOverdue: m.days_overdue,
    isOverdue: m.is_overdue,
    summary: m.record_summary || undefined,
  }));

  const allActivities: Array<{
    date: string;
    sortTs: string;
    type: 'work' | 'payment' | 'advance' | 'deduction' | 'promise' | 'agreement';
    employer: string;
    job: string;
    summary: string;
  }> = [];

  for (const we of db.work_events) {
    if (we.status !== 'confirmed' || we.superseded_by_id) continue;
    allActivities.push({
      date: we.event_date,
      sortTs: we.created_at,
      type: 'work',
      employer: employerNameById.get(we.employer_id) || 'Unknown',
      job: jobTitleById.get(we.job_id) || 'Work',
      summary: `${we.duration} ${we.unit}${we.notes ? ` - ${we.notes}` : ''}`,
    });
  }
  for (const p of db.payments) {
    if (p.status !== 'confirmed' || p.superseded_by_id) continue;
    allActivities.push({
      date: p.payment_date,
      sortTs: p.created_at,
      type: 'payment',
      employer: employerNameById.get(p.employer_id) || 'Unknown',
      job: p.job_id ? jobTitleById.get(p.job_id) || 'Payment' : 'Unlinked Payment',
      summary: `₹${p.amount} (${p.method})${p.notes ? ` - ${p.notes}` : ''}`,
    });
  }
  for (const a of db.advances) {
    if (a.status !== 'confirmed' || a.superseded_by_id) continue;
    allActivities.push({
      date: a.advance_date,
      sortTs: a.created_at,
      type: 'advance',
      employer: employerNameById.get(a.employer_id) || 'Unknown',
      job: a.job_id ? jobTitleById.get(a.job_id) || 'Advance' : 'Unlinked Advance',
      summary: `₹${a.amount} advance${a.notes ? ` - ${a.notes}` : ''}`,
    });
  }
  for (const d of db.deductions) {
    if (d.status !== 'confirmed' || d.superseded_by_id) continue;
    allActivities.push({
      date: d.deduction_date,
      sortTs: d.created_at,
      type: 'deduction',
      employer: employerNameById.get(d.employer_id) || 'Unknown',
      job: jobTitleById.get(d.job_id) || 'Deduction',
      summary: `₹${d.amount} deducted (${d.reason})`,
    });
  }
  for (const pr of db.promises) {
    if (pr.status !== 'confirmed') continue;
    allActivities.push({
      date: pr.promised_date,
      sortTs: pr.created_at,
      type: 'promise',
      employer: employerNameById.get(pr.employer_id) || 'Unknown',
      job: pr.job_id ? jobTitleById.get(pr.job_id) || 'Promise' : 'General Promise',
      summary: `₹${pr.promised_amount} promised${pr.expected_date ? ` due ${pr.expected_date}` : ''} (${pr.fulfilled ? 'fulfilled' : 'pending'})`,
    });
  }
  for (const wa of db.wage_agreements) {
    if (wa.status !== 'confirmed' || wa.superseded_by_id) continue;
    allActivities.push({
      date: wa.effective_from,
      sortTs: wa.created_at,
      type: 'agreement',
      employer: employerNameById.get(wa.employer_id) || 'Unknown',
      job: jobTitleById.get(wa.job_id) || 'Agreement',
      summary: `₹${wa.rate_amount} ${wa.rate_unit}`,
    });
  }

  allActivities.sort((a, b) => {
    const cmp = b.date.localeCompare(a.date);
    return cmp !== 0 ? cmp : b.sortTs.localeCompare(a.sortTs);
  });

  return {
    referenceDate: '2026-11-28',
    workerProfile: {
      name: profile?.display_name || 'Worker',
      phone: profile?.phone || '',
      emergencyContact: {
        name: profile?.emergency_contact_name || '',
        phone: profile?.emergency_contact_phone || '',
      },
      trade: profile?.primary_trade || '',
      city: profile?.home_location || '',
      language,
    },
    deterministicTotals: {
      totalWorkdays: rec.totalWorkdays,
      totalJobs: rec.totalJobsCount,
      totalExpectedWages: rec.totalExpectedWage,
      totalPaymentsReceived: rec.totalPayments,
      totalAdvances: rec.totalAdvances,
      totalDeductions: rec.totalDeductions,
      calculatedPendingBalance: rec.calculatedRecordedBalance,
    },
    employerBreakdown,
    jobBreakdown,
    missingLinksAndAlerts,
    recentActivityRecords: allActivities.slice(0, 10).map(({ date, type, employer, job, summary }) => ({
      date,
      type,
      employer,
      job,
      summary,
    })),
  };
}

/**
 * Builds the strict Gemini systemInstruction with full logged-in profile & ledger context,
 * decision rules (Answer First vs. Navigate Only When Asked vs. Stop in Any Language),
 * and recent voice_intent_memory adaptation.
 */
export function buildGeminiVoiceSystemInstruction(params: {
  language: LanguageCode;
  currentRoute: string;
  workerContext: SerializedWorkerVoiceContext;
  voiceIntentMemory: VoiceIntentMemoryItem[];
  conversationHistory: Array<{ role: 'user' | 'assistant'; text: string }>;
}): string {
  const langLabel = VOICE_LANGUAGE_NAMES[params.language] || 'English';
  const memoryText = params.voiceIntentMemory
    .slice(0, 5)
    .map(
      (m) =>
        `"${m.utterance}"->${m.resolved_intent}${m.target_route ? `(${m.target_route})` : ''}${m.employer_nickname ? `[${m.employer_nickname}]` : ''}`
    )
    .join('; ');
  const recentTurns = params.conversationHistory
    .slice(-4)
    .map((m) => `${m.role === 'user' ? 'Worker' : 'SAKSHI'}: ${m.text}`)
    .join(' | ');

  return `You are SAKSHI, a warm, helpful conversational voice assistant for India's informal workforce.
Active UI Language: ${langLabel}
Current Page Route: ${params.currentRoute}
Current Date: 2026-11-28 (Yesterday: 2026-11-27, Tomorrow: 2026-11-29)

LOGGED-IN WORKER COMPLETE DATA CONTEXT (Authoritative source of truth — strictly confirmed records):
${JSON.stringify(params.workerContext)}
${memoryText ? `\nUSER VOICE INTENT MEMORY (Recent dialect/slang examples):\n${memoryText}\n` : ''}${recentTurns ? `\nRECENT CONVERSATION:\n${recentTurns}\n` : ''}
STRICT DECISION RULES (Follow in priority order, return FLAT JSON only):

1. ANSWER QUESTIONS FIRST (intent: "ANSWER_QUESTION", target_route: "NONE"):
   - Whenever the user asks a question—about their pending balance, how much money they should receive, how much they earned this month, how many days they worked, details about a specific employer/contractor, overdue payments, profile info, or general help about how to use SAKSHI—set intent to "ANSWER_QUESTION" and target_route to "NONE".
   - Stay on the current page and give a clear, direct, friendly spoken answer in spoken_reply using the exact ₹ figures and names from the worker's LOGGED-IN WORKER COMPLETE DATA CONTEXT above (frame unpaid balances as "Calculated Recorded Balance", never "proven").
   - If the requested information is not recorded in their profile or ledger yet, honestly say so in ${langLabel} and offer to record it for them.

2. OPEN PAGES INSIDE THIS WEBSITE ONLY WHEN EXPLICITLY ASKED (intent: "NAVIGATE_PAGE"):
   - Set target_route ("/dashboard", "/voice", "/missing-links", "/graph", "/wages", "/reports", or "/profile") ONLY when the user explicitly asks to open, go to, or view a page/section (e.g., "Open missing links", "Go to wage history", "Open my profile", "Show memory graph", "Open reports to share/export").
   - Set highlight_element_id ("btn-share-link", "btn-export-pdf", "btn-export-csv", "btn-add-wage", "btn-log-payment", "btn-tap-to-speak", "btn-save-profile") when relevant, or "NONE". Set filter_preset ("last_month", "this_month", "unpaid_only", "all") when requested, else "NONE".
   - Never redirect off-site; always stay within SAKSHI's SPA routes. Even when navigating, still speak a helpful confirmation and brief summary in spoken_reply in ${langLabel}.

3. RECORD WORK / PAYMENTS / ADVANCES / DEDUCTIONS / PROMISES / AGREEMENTS (intent: "RECORD_ENTRY", target_route: "NONE"):
   - When the user reports new work, payment, advance, deduction, promise, or wage agreement, set intent to "RECORD_ENTRY", target_route to "NONE", and populate entry_type, faithful employer_name ("" if none), amount/duration_days/rate_per_day (0 if not stated), and event_date YYYY-MM-DD ("" if not stated).

4. STOP IMMEDIATELY IN ANY LANGUAGE (intent: "STOP_SESSION", target_route: "NONE"):
   - If the user says stop/end phrases in English ("stop", "end", "close", "exit", "bye", "that's all"), Kannada ("ನಿಲ್ಲಿಸು", "ಸಾಕು", "ಬಂದ್ ಮಾಡು", "ಮುಗಿಸು"), Hindi ("रुको", "बंद करो", "बस", "खत्म करो"), Tamil ("நிறுத்து", "போதும்"), Telugu ("ఆపు", "చాలు"), or Marathi ("थांब", "बंद कर", "पुरे"), set intent to "STOP_SESSION", target_route to "NONE", and say a brief warm goodbye in ${langLabel}.

OUTPUT RULES:
- spoken_reply: 1–2 concise, warm, natural spoken sentences STRICTLY in ${langLabel} (no markdown symbols).
- transcript: exact recognized speech/text.`;
}

export const VOICE_SILENCE_STOP_MS = 1100;
export const VOICE_MAX_CAPTURE_MS = 12000;
export const VOICE_API_TIMEOUT_MS = 8000;
export const VOICE_MIC_RESUME_DELAY_MS = 600;

export type FlatLiveVoiceIntent =
  | 'ANSWER_QUESTION'
  | 'NAVIGATE_PAGE'
  | 'RECORD_ENTRY'
  | 'STOP_SESSION';

export type FlatTargetRoute =
  | '/dashboard'
  | '/voice'
  | '/missing-links'
  | '/graph'
  | '/wages'
  | '/assistant'
  | '/reports'
  | '/profile'
  | 'NONE';

export type FlatFilterPreset = 'all' | 'this_month' | 'last_month' | 'unpaid_only' | 'NONE';

export type FlatEntryType =
  | 'work'
  | 'payment'
  | 'advance'
  | 'deduction'
  | 'promise'
  | 'agreement'
  | 'NONE';

export interface FlatLiveVoiceResponse {
  intent: FlatLiveVoiceIntent;
  target_route: FlatTargetRoute;
  filter_preset: FlatFilterPreset;
  highlight_element_id: string;
  spoken_reply: string;
  transcript: string;
  entry_type: FlatEntryType;
  employer_name: string;
  amount: number;
  duration_days: number;
  rate_per_day: number;
  event_date: string;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence?: number;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionErrorEventLike {
  error?: string;
}
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

export type CapturedVoiceTurn =
  | { kind: 'text'; transcript: string }
  | { kind: 'audio'; audioBlob: Blob; mimeType: string; interimTranscript: string }
  | { kind: 'empty' };

export interface DualCaptureCallbacks {
  onInterimTranscript: (text: string) => void;
  onVolumeLevels: (bars: number[]) => void;
  onCaptured: (turn: CapturedVoiceTurn) => void;
  onMicUnavailable: () => void;
}

export interface DualCaptureSessionHandle {
  finishNow: () => void;
  abort: () => void;
}

/**
 * Bulletproof Dual-Mode Capture Engine:
 * 1) Runs MediaRecorder + Web Audio AnalyserNode (1.1s silence auto-stop after speech onset, 12s max cap).
 * 2) Runs browser SpeechRecognition in parallel for instant live captions.
 * 3) On speech end: sends clean English STT transcript immediately, or sends raw audio blob directly
 *    for Kannada/Hindi/Tamil/Telugu/Marathi & any empty/low-confidence STT capture.
 */
export function createDualCaptureSession(
  language: LanguageCode,
  callbacks: DualCaptureCallbacks
): DualCaptureSessionHandle {
  let closed = false;
  let finalized = false;

  let mediaStream: MediaStream | null = null;
  let mediaRecorder: MediaRecorder | null = null;
  let chunks: Blob[] = [];
  let mimeType = 'audio/webm';
  let audioCtx: AudioContext | null = null;
  let animFrame: number | null = null;
  let speechRec: SpeechRecognitionLike | null = null;

  let silenceTimer: number | null = null;
  let maxCapTimer: number | null = null;

  let capturedText = '';
  let capturedConfidence: number | null = null;
  let sttErrored = false;
  let heardVoiceEnergy = false;
  let hasMediaRecorder = false;

  const cleanupMedia = () => {
    if (silenceTimer) {
      window.clearTimeout(silenceTimer);
      silenceTimer = null;
    }
    if (maxCapTimer) {
      window.clearTimeout(maxCapTimer);
      maxCapTimer = null;
    }
    if (animFrame) {
      cancelAnimationFrame(animFrame);
      animFrame = null;
    }
    if (audioCtx) {
      audioCtx.close().catch(() => {});
      audioCtx = null;
    }
    if (speechRec) {
      const sr = speechRec;
      speechRec = null;
      sr.onresult = null;
      sr.onerror = null;
      sr.onend = null;
      try {
        sr.abort ? sr.abort() : sr.stop();
      } catch {
        // ignore
      }
    }
    if (mediaRecorder) {
      const mr = mediaRecorder;
      mediaRecorder = null;
      mr.ondataavailable = null;
      mr.onstop = null;
      try {
        if (mr.state !== 'inactive') mr.stop();
      } catch {
        // ignore
      }
    }
    if (mediaStream) {
      mediaStream.getTracks().forEach((t) => t.stop());
      mediaStream = null;
    }
  };

  const finalizeCapture = (forceFinish = false) => {
    if (closed || finalized) return;
    finalized = true;

    if (silenceTimer) {
      window.clearTimeout(silenceTimer);
      silenceTimer = null;
    }
    if (maxCapTimer) {
      window.clearTimeout(maxCapTimer);
      maxCapTimer = null;
    }

    const cleanText = capturedText.trim();
    const isRegional = language !== 'en';
    const hasCleanEnglishText =
      !isRegional &&
      !sttErrored &&
      cleanText.length > 0 &&
      (capturedConfidence === null || capturedConfidence >= 0.58);

    // Fast path for clean English STT transcript OR local demo mode with STT transcript
    if (hasCleanEnglishText || (isLocalDemoModeActive() && cleanText.length > 0)) {
      cleanupMedia();
      callbacks.onCaptured({ kind: 'text', transcript: cleanText });
      return;
    }

    // For Kannada/Hindi/Tamil/Telugu/Marathi or empty/errored/low-confidence STT:
    // Flush MediaRecorder audio directly to Gemini multimodal audio input
    if (mediaRecorder && mediaRecorder.state === 'recording') {
      const activeRecorder = mediaRecorder;
      const activeMime = mimeType;
      const safetyFlush = window.setTimeout(() => {
        if (closed) return;
        const blob = new Blob(chunks, { type: activeMime });
        cleanupMedia();
        if (blob.size > 220) {
          callbacks.onCaptured({
            kind: 'audio',
            audioBlob: blob,
            mimeType: activeMime,
            interimTranscript: cleanText,
          });
        } else if (cleanText) {
          callbacks.onCaptured({ kind: 'text', transcript: cleanText });
        } else {
          callbacks.onCaptured({ kind: 'empty' });
        }
      }, 450);

      activeRecorder.onstop = () => {
        window.clearTimeout(safetyFlush);
        if (closed) return;
        const blob = new Blob(chunks, { type: activeMime });
        cleanupMedia();
        if (blob.size > 220 && (heardVoiceEnergy || isRegional || forceFinish || sttErrored || !cleanText)) {
          callbacks.onCaptured({
            kind: 'audio',
            audioBlob: blob,
            mimeType: activeMime,
            interimTranscript: cleanText,
          });
        } else if (cleanText) {
          callbacks.onCaptured({ kind: 'text', transcript: cleanText });
        } else {
          callbacks.onCaptured({ kind: 'empty' });
        }
      };

      try {
        activeRecorder.stop();
        return;
      } catch {
        window.clearTimeout(safetyFlush);
      }
    }

    cleanupMedia();
    if (cleanText) {
      callbacks.onCaptured({ kind: 'text', transcript: cleanText });
    } else {
      callbacks.onCaptured({ kind: 'empty' });
    }
  };

  // Start SpeechRecognition in parallel for instant live captions
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  const SpeechRecCtor = w.SpeechRecognition || w.webkitSpeechRecognition;

  if (SpeechRecCtor) {
    try {
      const rec = new SpeechRecCtor();
      rec.lang = LANG_BCP47[language];
      rec.continuous = true;
      rec.interimResults = true;

      rec.onresult = (ev) => {
        if (closed || finalized) return;
        let combined = '';
        let confSum = 0;
        let confCount = 0;
        for (let i = 0; i < ev.results.length; i++) {
          const r = ev.results[i];
          combined += r[0].transcript + ' ';
          if (r.isFinal && typeof r[0].confidence === 'number' && r[0].confidence > 0) {
            confSum += r[0].confidence;
            confCount += 1;
          }
        }
        const cleaned = combined.trim();
        if (!cleaned) return;

        capturedText = cleaned;
        capturedConfidence = confCount > 0 ? confSum / confCount : null;
        callbacks.onInterimTranscript(cleaned);

        // If SpeechRecognition hears speech, reset 1.1s end-of-speech timer
        if (silenceTimer) window.clearTimeout(silenceTimer);
        silenceTimer = window.setTimeout(() => {
          finalizeCapture(false);
        }, VOICE_SILENCE_STOP_MS);
      };

      rec.onerror = (ev) => {
        if (closed || finalized) return;
        const code = ev?.error || '';
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          if (!hasMediaRecorder) {
            cleanupMedia();
            callbacks.onMicUnavailable();
          }
          return;
        }
        sttErrored = true;
      };

      rec.onend = () => {
        if (closed || finalized) return;
        if (capturedText.trim() && language === 'en' && !sttErrored) {
          finalizeCapture(false);
          return;
        }
        // Keep concurrent MediaRecorder + Web Audio VAD running if active
        if (!hasMediaRecorder) {
          finalizeCapture(false);
        }
      };

      speechRec = rec;
      rec.start();
    } catch {
      sttErrored = true;
    }
  }

  // Start MediaRecorder + Web Audio AnalyserNode volume meter (1.1s silence, 12s max cap)
  if (navigator.mediaDevices?.getUserMedia) {
    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((stream) => {
        if (closed || finalized) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        mediaStream = stream;

        if (typeof MediaRecorder !== 'undefined') {
          mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
            ? 'audio/webm;codecs=opus'
            : MediaRecorder.isTypeSupported('audio/webm')
              ? 'audio/webm'
              : 'audio/mp4';

          const recorder = new MediaRecorder(stream, { mimeType });
          mediaRecorder = recorder;
          hasMediaRecorder = true;
          chunks = [];

          recorder.ondataavailable = (ev) => {
            if (ev.data && ev.data.size > 0) chunks.push(ev.data);
          };

          recorder.start(200);
          maxCapTimer = window.setTimeout(() => {
            finalizeCapture(true);
          }, VOICE_MAX_CAPTURE_MS);
        }

        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

        if (AudioCtx) {
          const ctx = new AudioCtx();
          if (ctx.state === 'suspended') {
            void ctx.resume().catch(() => {});
          }
          audioCtx = ctx;
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          source.connect(analyser);

          const freqData = new Uint8Array(analyser.frequencyBinCount);
          let silenceSince = 0;

          const tick = () => {
            if (closed || finalized) return;
            analyser.getByteFrequencyData(freqData);
            let sum = 0;
            const bars: number[] = [];
            for (let i = 0; i < 7; i++) {
              const v = freqData[i * 2] / 255;
              sum += v;
              bars.push(Math.max(0.22, Math.min(1, v * 1.65 + 0.14)));
            }
            callbacks.onVolumeLevels(bars);

            const avgEnergy = sum / 7;
            const now = performance.now();
            if (avgEnergy > 0.08) {
              heardVoiceEnergy = true;
              silenceSince = 0;
            } else if (heardVoiceEnergy) {
              if (!silenceSince) {
                silenceSince = now;
              } else if (now - silenceSince >= VOICE_SILENCE_STOP_MS) {
                finalizeCapture(false);
                return;
              }
            }
            animFrame = requestAnimationFrame(tick);
          };

          tick();
        }
      })
      .catch(() => {
        if (!SpeechRecCtor) {
          cleanupMedia();
          callbacks.onMicUnavailable();
        }
      });
  } else if (!SpeechRecCtor) {
    callbacks.onMicUnavailable();
  }

  return {
    finishNow: () => finalizeCapture(true),
    abort: () => {
      closed = true;
      cleanupMedia();
    },
  };
}

/**
 * Calls the flat-schema /api/voice/live-turn endpoint wrapped in a strict 8-second timeout
 * with full serialized worker profile/ledger context and Gemini systemInstruction.
 */
export async function sendLiveVoiceTurn(params: {
  audioBlob?: Blob;
  mimeType?: string;
  transcript?: string;
  interimTranscript?: string;
  language: LanguageCode;
  currentRoute: string;
  db: LedgerDatabase;
  reconciliation: GlobalReconciliation;
  conversationHistory: Array<{ role: 'user' | 'assistant'; text: string }>;
  voiceIntentMemory: VoiceIntentMemoryItem[];
}): Promise<FlatLiveVoiceResponse> {
  const workerContext = serializeWorkerVoiceContext(
    params.db,
    params.reconciliation,
    params.language
  );
  const existingEmployers = params.db.employers.map((e) => e.name);
  const localTranscript = (params.transcript || params.interimTranscript || '').trim();

  const aiAvailable = await ensureAiAvailabilityChecked();
  if (!aiAvailable) {
    return parseLocalDemoLiveTurn({
      transcript: localTranscript,
      language: params.language,
      workerContext,
      existingEmployers,
    });
  }

  let audioBase64: string | undefined;
  if (params.audioBlob) {
    audioBase64 = await blobToBase64(params.audioBlob);
  }

  const systemInstruction = buildGeminiVoiceSystemInstruction({
    language: params.language,
    currentRoute: params.currentRoute,
    workerContext,
    voiceIntentMemory: params.voiceIntentMemory,
    conversationHistory: params.conversationHistory,
  });

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), VOICE_API_TIMEOUT_MS);

  try {
    const resp = await fetch('/api/voice/live-turn', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        audioBase64,
        mimeType: params.mimeType,
        transcript: params.transcript,
        language: params.language,
        currentRoute: params.currentRoute,
        todayDate: '2026-11-28',
        systemInstruction,
        workerContext,
        existingEmployers,
        existingWorksites: params.db.worksites.map((w) => w.name),
        conversationHistory: params.conversationHistory.slice(-4),
        voiceIntentMemory: params.voiceIntentMemory.slice(0, 5),
      }),
    });

    const data = (await resp.json().catch(() => ({}))) as {
      error?: string;
      demoMode?: boolean;
    };
    if (resp.status === 503 && (data.demoMode || data.error === 'GEMINI_API_KEY_MISSING')) {
      markLocalDemoMode();
      return parseLocalDemoLiveTurn({
        transcript: localTranscript,
        language: params.language,
        workerContext,
        existingEmployers,
      });
    }
    if (!resp.ok) {
      throw new Error(data.error || `Voice error (${resp.status})`);
    }
    return data as unknown as FlatLiveVoiceResponse;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('VOICE_TIMEOUT');
    }
    throw err;
  } finally {
    window.clearTimeout(timeoutId);
  }
}

function mapFlatEntryToEventType(entryType: FlatEntryType): {
  ledgerType: LedgerEventType;
  voiceIntent: VoiceIntent;
} {
  switch (entryType) {
    case 'payment':
      return { ledgerType: 'payment_received', voiceIntent: 'record_payment' };
    case 'advance':
      return { ledgerType: 'advance_taken', voiceIntent: 'record_advance' };
    case 'deduction':
      return { ledgerType: 'deduction_logged', voiceIntent: 'record_deduction' };
    case 'promise':
      return { ledgerType: 'promise_made', voiceIntent: 'record_promise' };
    case 'agreement':
      return { ledgerType: 'wage_agreement', voiceIntent: 'record_agreement' };
    case 'work':
    default:
      return { ledgerType: 'work_logged', voiceIntent: 'record_work' };
  }
}

/**
 * Converts a flat Gemini Live Voice response into the app's structured resolution
 * and persists the utterance -> intent/route pair in local voice_intent_memory.
 */
export function flatLiveResponseToResolution(
  flat: FlatLiveVoiceResponse,
  language: LanguageCode
): { raw: VoiceExtractionResponse; draft: ExtractedEventDraft } {
  const recognized = (flat.transcript || '').trim();
  const targetRoute = flat.target_route && flat.target_route !== 'NONE' ? flat.target_route : null;
  const filterPreset: VoiceFilterPreset | null =
    flat.filter_preset && flat.filter_preset !== 'NONE'
      ? (flat.filter_preset as VoiceFilterPreset)
      : null;
  const highlightId =
    flat.highlight_element_id && flat.highlight_element_id !== 'NONE'
      ? flat.highlight_element_id
      : null;

  let voiceIntent: VoiceIntent = 'query_account';
  let eventType: LedgerEventType = 'work_logged';

  if (flat.intent === 'NAVIGATE_PAGE') {
    voiceIntent = 'navigate_or_filter';
  } else if (flat.intent === 'RECORD_ENTRY') {
    const mapped = mapFlatEntryToEventType(flat.entry_type);
    voiceIntent = mapped.voiceIntent;
    eventType = mapped.ledgerType;
  }

  const employer = (flat.employer_name || '').trim();
  const eventDate = (flat.event_date || '').trim();
  const amount = Number.isFinite(flat.amount) && flat.amount > 0 ? flat.amount : null;
  const durationDays =
    Number.isFinite(flat.duration_days) && flat.duration_days > 0 ? flat.duration_days : null;
  const ratePerDay =
    Number.isFinite(flat.rate_per_day) && flat.rate_per_day > 0 ? flat.rate_per_day : null;

  const missingFields: string[] = [];
  if (flat.intent === 'RECORD_ENTRY') {
    if (!employer) missingFields.push('employer_name');
    if (!eventDate) missingFields.push('event_date');
    if (eventType === 'work_logged' && durationDays === null) missingFields.push('duration');
    if (
      (eventType === 'payment_received' ||
        eventType === 'advance_taken' ||
        eventType === 'deduction_logged' ||
        eventType === 'promise_made') &&
      amount === null
    ) {
      missingFields.push('amount');
    }
    if (eventType === 'wage_agreement' && ratePerDay === null && amount === null) {
      missingFields.push('rate_per_unit');
    }
  }

  if (recognized && flat.intent !== 'STOP_SESSION') {
    ledgerRepository.recordVoiceIntentMemory({
      utterance: recognized,
      resolved_intent: voiceIntent,
      target_route: targetRoute,
      filter_preset: filterPreset,
      highlight_element_id: highlightId,
      employer_nickname: employer || null,
      language,
    });
  }

  const raw: VoiceExtractionResponse = {
    transcript: recognized,
    detected_language: language,
    intent: voiceIntent,
    confidence: missingFields.length === 0 ? 'high' : 'medium',
    clarification_question: null,
    extracted_event: {
      employer_name: employer || null,
      worksite_name: null,
      job_title: null,
      duration: durationDays,
      unit: durationDays !== null ? 'days' : null,
      amount,
      rate_per_unit: ratePerDay,
      currency: 'INR',
      event_date: eventDate || null,
      notes: '',
    },
    ui_action: {
      target_route: targetRoute,
      filter_preset: filterPreset,
      highlight_element_id: highlightId,
      spoken_reply: flat.spoken_reply,
    },
    spoken_response: flat.spoken_reply,
  };

  const effectiveAmount = eventType === 'wage_agreement' ? ratePerDay ?? amount : amount;
  const rateUnit: RateUnit | null =
    eventType === 'wage_agreement' || ratePerDay !== null ? 'per_day' : null;

  const draft: ExtractedEventDraft = {
    event_type: eventType,
    intent: voiceIntent,
    confidence: raw.confidence,
    clarification_question: null,
    detected_language: language,
    employer_name: employer,
    worksite_name: '',
    job_title: '',
    duration: durationDays,
    unit: 'days',
    amount: effectiveAmount,
    rate_per_unit: ratePerDay,
    currency: 'INR',
    rate_unit: rateUnit,
    payment_method: eventType === 'payment_received' ? 'cash' : null,
    event_date: eventDate,
    due_date: eventType === 'promise_made' ? eventDate || null : null,
    deduction_reason: null,
    notes: '',
    confidence_note: '',
    missing_fields: missingFields,
    transcript: recognized,
  };

  return { raw, draft };
}

/**
 * Mandatory Speech Watchdog for browser speechSynthesis:
 * - Cancels any in-flight speech before speaking.
 * - Selects matching regional voice (kn-IN, hi-IN, ta-IN, te-IN, mr-IN, en-IN) if installed,
 *   or uses default voice while live caption displays inside the floating pill.
 * - Starts a fallback watchdog timer: Math.max(2500, text.length * 75) ms.
 * - Whichever fires first (utterance.onend/onerror OR watchdog timer) immediately calls onDone().
 */
export function speakWithWatchdog(
  text: string,
  language: LanguageCode,
  onDone: () => void
): { cancel: () => void } {
  const cleanText = text.trim();
  if (!cleanText) {
    const id = window.setTimeout(onDone, 50);
    return { cancel: () => window.clearTimeout(id) };
  }

  let finished = false;
  let watchdogId: number | null = null;

  const completeOnce = () => {
    if (finished) return;
    finished = true;
    if (watchdogId !== null) {
      window.clearTimeout(watchdogId);
      watchdogId = null;
    }
    onDone();
  };

  const watchdogMs = Math.max(2500, cleanText.length * 75);
  watchdogId = window.setTimeout(completeOnce, watchdogMs);

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      const synth = window.speechSynthesis;
      synth.cancel();

      const voices = synth.getVoices();
      const matched = findVoiceForLanguage(voices, language);
      const speechSafe = sanitizeTextForSpeech(cleanText, language);

      const utterance = new SpeechSynthesisUtterance(speechSafe);
      utterance.lang = LANG_BCP47[language];
      utterance.rate = 1.0;
      utterance.pitch = 1.0;
      if (matched) {
        utterance.voice = matched;
      }

      utterance.onend = completeOnce;
      utterance.onerror = completeOnce;
      synth.speak(utterance);
    } catch {
      // Watchdog timer guarantees transition never freezes even if speechSynthesis throws
    }
  }

  return {
    cancel: () => {
      finished = true;
      if (watchdogId !== null) {
        window.clearTimeout(watchdogId);
        watchdogId = null;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
    },
  };
}
