import type {
  ExtractedEventDraft,
  LanguageCode,
  LedgerEventType,
  PaymentMethod,
  RateUnit,
  VoiceExtractionResponse,
  VoiceIntent,
  VoiceIntentMemoryItem,
} from '../types/ledger';
import {
  answerLocalDemoQuestion,
  ensureAiAvailabilityChecked,
  markLocalDemoMode,
  parseLocalDemoVoiceExtraction,
} from './localDemoParser';

const REFERENCE_CURRENT_DATE = '2026-11-28';

function mapIntentToEventType(intent: VoiceIntent): LedgerEventType {
  switch (intent) {
    case 'record_payment':
      return 'payment_received';
    case 'record_agreement':
      return 'wage_agreement';
    case 'record_advance':
      return 'advance_taken';
    case 'record_deduction':
      return 'deduction_logged';
    case 'record_promise':
      return 'promise_made';
    case 'record_work':
    case 'correct_entry':
    case 'query_account':
    default:
      return 'work_logged';
  }
}

function inferRateUnit(unit: string | null | undefined): RateUnit {
  if (unit === 'hours') return 'per_hour';
  if (unit === 'tasks') return 'per_unit';
  return 'per_day';
}

function inferPaymentMethod(transcript: string, notes: string): PaymentMethod {
  const combined = `${transcript} ${notes}`.toLowerCase();
  if (
    combined.includes('upi') ||
    combined.includes('phonepe') ||
    combined.includes('gpay') ||
    combined.includes('paytm') ||
    combined.includes('यूपीआई')
  ) {
    return 'upi';
  }
  if (combined.includes('bank') || combined.includes('account') || combined.includes('transfer')) {
    return 'bank';
  }
  return 'cash';
}

function buildExtractedEventDraft(
  raw: VoiceExtractionResponse,
  fallbackTranscript?: string
): ExtractedEventDraft {
  const ev = raw.extracted_event || {
    employer_name: null,
    worksite_name: null,
    job_title: null,
    duration: null,
    unit: null,
    amount: null,
    rate_per_unit: null,
    currency: 'INR' as const,
    event_date: null,
    notes: '',
  };

  const eventType = mapIntentToEventType(raw.intent);
  const missingFields: string[] = [];
  if (!ev.employer_name) missingFields.push('employer_name');
  if (!ev.event_date) missingFields.push('event_date');
  if (eventType === 'work_logged' && ev.duration === null) missingFields.push('duration');
  if (
    (eventType === 'payment_received' ||
      eventType === 'advance_taken' ||
      eventType === 'deduction_logged' ||
      eventType === 'promise_made') &&
    ev.amount === null
  ) {
    missingFields.push('amount');
  }
  if (eventType === 'wage_agreement' && ev.rate_per_unit === null && ev.amount === null) {
    missingFields.push('rate_per_unit');
  }

  // For wage_agreement, prefer rate_per_unit as the primary editable amount
  const effectiveAmount =
    eventType === 'wage_agreement' ? ev.rate_per_unit ?? ev.amount : ev.amount;

  return {
    event_type: eventType,
    intent: raw.intent,
    confidence: raw.confidence,
    clarification_question: raw.clarification_question ?? null,
    detected_language: raw.detected_language,
    employer_name: ev.employer_name || '',
    worksite_name: ev.worksite_name || '',
    job_title: ev.job_title || '',
    duration: ev.duration ?? null,
    unit: ev.unit || 'days',
    amount: effectiveAmount ?? null,
    rate_per_unit: ev.rate_per_unit ?? null,
    currency: ev.currency || 'INR',
    rate_unit:
      eventType === 'wage_agreement' || ev.rate_per_unit !== null
        ? inferRateUnit(ev.unit)
        : null,
    payment_method:
      eventType === 'payment_received' ||
      (eventType === 'work_logged' && effectiveAmount !== null && effectiveAmount > 0)
        ? inferPaymentMethod(raw.transcript || '', ev.notes || '')
        : null,
    event_date: ev.event_date || '',
    due_date: eventType === 'promise_made' ? ev.event_date || null : null,
    deduction_reason: eventType === 'deduction_logged' ? ev.notes || '' : null,
    notes: ev.notes || '',
    confidence_note: raw.clarification_question || '',
    missing_fields: missingFields,
    transcript: raw.transcript || fallbackTranscript || '',
  };
}

function normalizeVoiceResponse(data: Record<string, unknown>): VoiceExtractionResponse {
  const raw = data as unknown as VoiceExtractionResponse;
  const spoken =
    (typeof raw.spoken_response === 'string' && raw.spoken_response.trim()) ||
    (typeof raw.ui_action?.spoken_reply === 'string' && raw.ui_action.spoken_reply.trim()) ||
    '';
  return {
    ...raw,
    spoken_response: spoken,
    ui_action: {
      target_route: raw.ui_action?.target_route ?? null,
      filter_preset: raw.ui_action?.filter_preset ?? null,
      highlight_element_id: raw.ui_action?.highlight_element_id ?? null,
      spoken_reply: spoken,
    },
  };
}

export async function extractVoiceEventDraft(params: {
  audioBase64?: string;
  mimeType?: string;
  transcript?: string;
  language: LanguageCode;
  currentRoute?: string;
  existingEmployers: string[];
  existingWorksites?: string[];
  existingJobs: Array<{ title: string; employer: string; worksite?: string }>;
  ledgerSummary?: Record<string, unknown>;
  conversationHistory?: Array<{ role: 'user' | 'assistant'; text: string }>;
}): Promise<{ raw: VoiceExtractionResponse; draft: ExtractedEventDraft }> {
  const aiAvailable = await ensureAiAvailabilityChecked();
  if (!aiAvailable) {
    return parseLocalDemoVoiceExtraction({
      transcript: params.transcript,
      language: params.language,
      existingEmployers: params.existingEmployers,
      ledgerSummary: params.ledgerSummary,
    });
  }

  const resp = await fetch('/api/voice/transcribe-and-extract', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...params,
      currentRoute: params.currentRoute || '/voice',
      todayDate: REFERENCE_CURRENT_DATE,
    }),
  });

  const data = await resp.json().catch(() => ({}));
  if (resp.status === 503 && (data.demoMode || data.error === 'GEMINI_API_KEY_MISSING')) {
    markLocalDemoMode();
    return parseLocalDemoVoiceExtraction({
      transcript: params.transcript,
      language: params.language,
      existingEmployers: params.existingEmployers,
      ledgerSummary: params.ledgerSummary,
    });
  }
  if (!resp.ok) {
    throw new Error(data.error || 'Could not extract voice note.');
  }

  const raw = normalizeVoiceResponse(data);
  const draft = buildExtractedEventDraft(raw, params.transcript);
  return { raw, draft };
}

export async function navigateAndExtractVoiceCommand(params: {
  audioBase64?: string;
  mimeType?: string;
  transcript?: string;
  language: LanguageCode;
  currentRoute: string;
  existingEmployers: string[];
  existingWorksites?: string[];
  existingJobs: Array<{ title: string; employer: string; worksite?: string }>;
  ledgerSummary?: Record<string, unknown>;
  conversationHistory?: Array<{ role: 'user' | 'assistant'; text: string }>;
  voiceIntentMemory?: VoiceIntentMemoryItem[];
}): Promise<{ raw: VoiceExtractionResponse; draft: ExtractedEventDraft }> {
  const aiAvailable = await ensureAiAvailabilityChecked();
  if (!aiAvailable) {
    return parseLocalDemoVoiceExtraction({
      transcript: params.transcript,
      language: params.language,
      existingEmployers: params.existingEmployers,
      ledgerSummary: params.ledgerSummary,
    });
  }

  const resp = await fetch('/api/voice/navigate-and-extract', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...params,
      todayDate: REFERENCE_CURRENT_DATE,
    }),
  });

  const data = await resp.json().catch(() => ({}));
  if (resp.status === 503 && (data.demoMode || data.error === 'GEMINI_API_KEY_MISSING')) {
    markLocalDemoMode();
    return parseLocalDemoVoiceExtraction({
      transcript: params.transcript,
      language: params.language,
      existingEmployers: params.existingEmployers,
      ledgerSummary: params.ledgerSummary,
    });
  }
  if (!resp.ok) {
    throw new Error(data.error || 'Could not understand voice command.');
  }

  const raw = normalizeVoiceResponse(data);
  const draft = buildExtractedEventDraft(raw, params.transcript);
  return { raw, draft };
}

export async function askMemoryAssistant(params: {
  question?: string;
  audioBase64?: string;
  mimeType?: string;
  language: LanguageCode;
  ledgerSummary: Record<string, unknown>;
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
}): Promise<{ question: string; answer: string }> {
  const aiAvailable = await ensureAiAvailabilityChecked();
  if (!aiAvailable) {
    return answerLocalDemoQuestion({
      question: params.question,
      language: params.language,
      ledgerSummary: params.ledgerSummary,
    });
  }

  const resp = await fetch('/api/assistant/query', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  const data = await resp.json().catch(() => ({}));
  if (resp.status === 503 && (data.demoMode || data.error === 'GEMINI_API_KEY_MISSING')) {
    markLocalDemoMode();
    return answerLocalDemoQuestion({
      question: params.question,
      language: params.language,
      ledgerSummary: params.ledgerSummary,
    });
  }
  if (!resp.ok) {
    throw new Error(data.error || 'Memory assistant could not answer right now.');
  }

  return data as { question: string; answer: string };
}

export async function synthesizeSpeech(
  text: string,
  language: LanguageCode
): Promise<{ audioBase64: string; mimeType: string }> {
  const aiAvailable = await ensureAiAvailabilityChecked();
  if (!aiAvailable) {
    throw new Error('Browser speech synthesis unavailable and cloud TTS is disabled in local demo mode.');
  }

  const resp = await fetch('/api/voice/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, language }),
  });

  const data = await resp.json().catch(() => ({}));
  if (resp.status === 503 && (data.demoMode || data.error === 'GEMINI_API_KEY_MISSING')) {
    markLocalDemoMode();
    throw new Error('Browser speech synthesis unavailable and cloud TTS is disabled in local demo mode.');
  }
  if (!resp.ok) {
    throw new Error(data.error || 'Could not play speech right now.');
  }

  return data as { audioBase64: string; mimeType: string };
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
