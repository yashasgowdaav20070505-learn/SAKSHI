import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(express.json({ limit: '15mb' }));

function getServerGeminiApiKey(): string {
  const raw = (process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || '').trim();
  if (
    !raw ||
    raw === 'your_gemini_api_key_here' ||
    raw === 'MY_GEMINI_API_KEY'
  ) {
    return '';
  }
  return raw;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = getServerGeminiApiKey();
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getFriendlyApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('GEMINI_API_KEY is not configured') || raw.includes('GEMINI_API_KEY_MISSING')) {
    return {
      status: 503,
      message: 'API key not set — running in local demo mode.',
    };
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message: 'Gemini API authentication failed. Please check the API key in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'AI quota temporarily exceeded. Please try again in a moment.',
    };
  }
  if (raw.includes('UNAVAILABLE') || raw.includes('503')) {
    return {
      status: 503,
      message: 'Gemini is temporarily experiencing high demand. Please tap retry in a moment.',
    };
  }
  return {
    status: 500,
    message: raw || 'Unable to process request right now.',
  };
}

async function generateWithRetry(
  ai: GoogleGenAI,
  primaryModel: string,
  fallbackModel: string,
  params: {
    contents: Parameters<GoogleGenAI['models']['generateContent']>[0]['contents'];
    config?: Parameters<GoogleGenAI['models']['generateContent']>[0]['config'];
    fastFailover?: boolean;
  }
) {
  const attempts = params.fastFailover
    ? [primaryModel, fallbackModel]
    : [primaryModel, primaryModel, fallbackModel];
  let lastErr: unknown;
  for (let i = 0; i < attempts.length; i++) {
    const model = attempts[i];
    const config =
      model === 'gemini-4-hydrogen'
        ? {
            ...params.config,
            temperature: undefined,
            maxOutputTokens: undefined,
            thinkingConfig: params.config?.thinkingConfig || { thinkingLevel: ThinkingLevel.LOW },
          }
        : model === 'gemini-3.1-flash-lite' && params.config?.thinkingConfig
          ? { ...params.config, thinkingConfig: undefined }
          : params.config;
    try {
      return await ai.models.generateContent({
        model,
        contents: params.contents,
        config,
      });
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('429');
      if (!isTransient || i === attempts.length - 1) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, params.fastFailover ? 150 : 600 * (i + 1)));
    }
  }
  throw lastErr;
}

// Health check (also reports whether a server Gemini API key is configured)
app.get('/api/health', (_req, res) => {
  const aiConfigured = Boolean(getServerGeminiApiKey());
  res.json({
    ok: true,
    service: 'sakshi-ledger-api',
    aiConfigured,
    demoMode: !aiConfigured,
  });
});

const LANGUAGE_LABELS: Record<string, string> = {
  en: 'English',
  kn: 'Kannada (ಕನ್ನಡ)',
  hi: 'Hindi (हिन्दी)',
  ta: 'Tamil (தமிழ்)',
  te: 'Telugu (తెలుగు)',
  mr: 'Marathi (मराठी)',
};

const NO_INFO_PHRASES: Record<string, string> = {
  en: 'You have not recorded any information about this yet.',
  kn: 'ನೀವು ಇದರ ಬಗ್ಗೆ ಇನ್ನೂ ಯಾವುದೇ ಮಾಹಿತಿಯನ್ನು ದಾಖಲಿಸಿಲ್ಲ.',
  hi: 'आपने अभी तक इसके बारे में कोई जानकारी दर्ज नहीं की है।',
  ta: 'இதைப் பற்றி நீங்கள் இன்னும் எந்தத் தகவலையும் பதிவு செய்யவில்லை.',
  te: 'దీని గురించి మీరు ఇంకా ఏ సమాచారాన్ని నమోదు చేయలేదు.',
  mr: 'तुम्ही याबद्दल अद्याप कोणतीही माहिती नोंदवलेली नाही.',
};

// 1. Unified Single-Pass Multimodal Audio & Text Event Extraction Engine
// Serves BOTH Voice Studio (/api/voice/transcribe-and-extract) and Live Floating Voice Assistant (/api/voice/navigate-and-extract)
// NEVER saves directly — returns strict structured JSON with extracted_event, ui_action, and spoken_response
interface UnifiedVoiceRequestBody {
  audioBase64?: string;
  mimeType?: string;
  transcript?: string;
  language?: 'en' | 'kn' | 'hi' | 'ta' | 'te' | 'mr';
  currentRoute?: string;
  todayDate?: string;
  existingEmployers?: string[];
  existingWorksites?: string[];
  existingJobs?: Array<{ title: string; employer: string; worksite?: string }>;
  ledgerSummary?: Record<string, unknown>;
  workerContext?: Record<string, unknown>;
  systemInstruction?: string;
  conversationHistory?: Array<{ role: 'user' | 'assistant'; text: string }>;
  voiceIntentMemory?: Array<{
    utterance: string;
    resolved_intent: string;
    target_route: string | null;
    filter_preset?: string | null;
    employer_nickname?: string | null;
  }>;
}

function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  parsed.setUTCDate(parsed.getUTCDate() + deltaDays);
  return parsed.toISOString().slice(0, 10);
}

function buildCompactLedgerJson(ledgerSummary?: Record<string, unknown>): string {
  if (!ledgerSummary) return '';
  const ls = ledgerSummary as Record<string, unknown>;
  const dws = (ls.deterministic_wage_summaries || {}) as Record<string, unknown>;
  const rawTotals = (dws.global_totals_inr || ls.totals || {}) as Record<string, unknown>;
  const employerList = Array.isArray(dws.by_employer)
    ? (dws.by_employer as Array<Record<string, unknown>>)
    : Array.isArray(ls.employers)
      ? (ls.employers as Array<Record<string, unknown>>)
      : [];
  const rawEmployers = employerList.slice(0, 8).map((e) => ({
    n: e.employer ?? e.name,
    exp: e.expected_wage_E_inr ?? e.totalExpectedWage,
    paid: e.payments_P_inr ?? e.totalPayments,
    adv: e.advances_A_inr ?? e.totalAdvances,
    bal: e.calculated_recorded_balance_B_inr ?? e.calculatedRecordedBalance,
    st: e.reconciliation_status ?? e.statusLabel,
  }));
  const alertsCount = Array.isArray(ls.missing_links_alerts)
    ? ls.missing_links_alerts.length
    : Array.isArray(ls.missingLinks)
      ? ls.missingLinks.length
      : 0;
  return JSON.stringify({
    t: {
      days: rawTotals.total_confirmed_workdays ?? rawTotals.totalWorkdays ?? 0,
      exp: rawTotals.recorded_expected_wages_E_inr ?? rawTotals.totalExpectedWage ?? 0,
      paid: rawTotals.recorded_payments_P_inr ?? rawTotals.totalPayments ?? 0,
      adv: rawTotals.recorded_advances_A_inr ?? rawTotals.totalAdvances ?? 0,
      ded: rawTotals.recorded_deductions_D_inr ?? rawTotals.totalDeductions ?? 0,
      bal:
        rawTotals.calculated_recorded_balance_B_worker_reported_inr ??
        rawTotals.calculatedRecordedBalance ??
        0,
    },
    emp: rawEmployers,
    alerts: alertsCount,
  });
}

async function runMultilingualAudioExtraction(
  body: UnifiedVoiceRequestBody,
  options: { liveFastMode?: boolean } = {}
) {
  const {
    audioBase64,
    mimeType,
    transcript: providedTranscript,
    language = 'en',
    currentRoute = '/dashboard',
    todayDate,
    existingEmployers = [],
    existingWorksites = [],
    existingJobs = [],
    ledgerSummary,
    conversationHistory = [],
    voiceIntentMemory = [],
  } = body;

  const cleanProvidedText = (providedTranscript || '').trim();
  if (!audioBase64 && !cleanProvidedText) {
    return {
      status: 400 as const,
      payload: {
        error: 'No audio recording or text note provided. Please speak clearly or enter a note.',
      },
    };
  }

  const ai = getGeminiClient();
  if (!ai) {
    return {
      status: 503 as const,
      payload: {
        error: 'GEMINI_API_KEY_MISSING',
        demoMode: true,
      },
    };
  }
  const referenceDate = todayDate || '2026-11-28';
  const yesterdayDate = shiftIsoDate(referenceDate, -1);
  const tomorrowDate = shiftIsoDate(referenceDate, 1);
  const langLabel = LANGUAGE_LABELS[language] || 'English';
  const noInfoPhrase = NO_INFO_PHRASES[language] || NO_INFO_PHRASES.en;

  const recentTurns = conversationHistory
    .slice(-4)
    .map((m) => `${m.role === 'user' ? 'W' : 'S'}:${m.text}`)
    .join(' | ');

  const fewShotMemory = voiceIntentMemory
    .slice(0, 5)
    .map(
      (m) =>
        `"${m.utterance}"->${m.resolved_intent}${m.target_route ? `(${m.target_route})` : ''}${m.employer_nickname ? `[${m.employer_nickname}]` : ''}`
    )
    .join('; ');

  const compactLedger = options.liveFastMode
    ? buildCompactLedgerJson(ledgerSummary)
    : ledgerSummary
      ? JSON.stringify(ledgerSummary)
      : '';

  const instructionText = options.liveFastMode
    ? `SAKSHI fast semantic voice NLP (${langLabel}). Output strict JSON.
Date:${referenceDate}(Yest:${yesterdayDate},Tom:${tomorrowDate}) Route:${currentRoute}
Employers:${JSON.stringify(existingEmployers)} Sites:${JSON.stringify(existingWorksites)}
${compactLedger ? `Confirmed:${compactLedger}\n` : ''}${fewShotMemory ? `UserMemory:${fewShotMemory}\n` : ''}${recentTurns ? `Ctx:${recentTurns}\n` : ''}Semantic Intent & Route Rules (understand colloquial speech in kn/hi/ta/te/mr/en—never require exact screen names):
- Share/send proof/export PDF/download statement ("Nanage ivaga share madbeku","Mujhe kisi ko bhejna hai","Download proof") -> navigate_or_filter, target_route:"/reports", highlight_element_id:"btn-share-link" or "btn-export-pdf".
- Owed/balance/earnings check ("Nanna duddu eshtu barbeku?","Mera kitna paisa baaki hai?","How much am I owed?") -> query_account, target_route:null (answer inline from Confirmed! Use "Calculated Recorded Balance", never "proven"). If missing say "${noInfoPhrase}".
- Incomplete/pending alerts/overdue ("Yavdu pending ide?","Kya adhoora hai?") -> navigate_or_filter, target_route:"/missing-links".
- Work connections/contractor graph ("Nanna kelasa mattu contractor connection torisu","Show work connections") -> navigate_or_filter, target_route:"/graph".
- Wage history/earnings/last month ("Kaleda tingala sambala torisu","Last month earnings") -> navigate_or_filter, target_route:"/wages", filter_preset:"last_month".
- Profile/phone/photo edit ("Nanna profile change madbeku","Edit phone or photo") -> navigate_or_filter, target_route:"/profile".
- Recording work/payment/agreement/advance/deduction/promise/correction -> record_work|record_payment|record_agreement|record_advance|record_deduction|record_promise|correct_entry, target_route:null. Keep spoken employer_name faithful (never invent missing dates/amounts; ask in clarification_question in ${langLabel}).
- transcript: exact speech/text. detected_language: kn|hi|ta|te|mr|en|mixed.
- spoken_response: 1-2 short natural spoken sentences STRICTLY in ${langLabel} (no markdown, exact ₹ for query_account).`
    : `You are SAKSHI, a single-pass multilingual Audio & Text Event Extraction Engine and Live Voice Assistant for India's informal workforce.
Process the worker's ${audioBase64 ? 'spoken audio recording' : 'spoken/written transcript'} in a SINGLE PASS and return strict JSON containing "transcript", "detected_language", "intent", "confidence", "clarification_question", "extracted_event", "ui_action", and "spoken_response".

Reference current date (TODAY): ${referenceDate}
Yesterday: ${yesterdayDate}
Tomorrow: ${tomorrowDate}
Active UI language (MANDATORY language for clarification_question, notes, and spoken_response): ${langLabel}
Current screen route: ${currentRoute}
Existing employers in worker's ledger (CONTEXT ONLY — NEVER auto-expand or rename the spoken employer): ${JSON.stringify(existingEmployers)}
Existing worksites in worker's ledger (CONTEXT ONLY — NEVER auto-expand or rename the spoken worksite): ${JSON.stringify(existingWorksites)}
Existing jobs in worker's ledger: ${JSON.stringify(existingJobs)}
${ledgerSummary ? `\nREAD-ONLY CONFIRMED WORKER LEDGER SUMMARY (Authoritative source of truth for query_account questions ONLY):\n${JSON.stringify(ledgerSummary)}\n` : ''}${recentTurns ? `\nRECENT LIVE CONVERSATION:\n${recentTurns}\n` : ''}

CRITICAL EXTRACTION & SCHEMA RULES:
1. "transcript": Exact faithful transcription of what was spoken (accurately preserve Kannada, Hindi, Tamil, Telugu, Marathi, English, or mixed code-switched speech such as "Naale Ravi contractor hattira 500 advance tagondiddini", including exact numbers and names). If text was provided, return it verbatim.
2. "detected_language": Classify strictly as "kn", "hi", "ta", "te", "mr", "en", or "mixed".
3. "intent": Classify strictly into ONE of:
   - "record_work": logging days, hours, shifts, or tasks worked (even if a daily rate and/or payment received is mentioned in the same sentence, e.g., "I worked 4 days for Ravi at 700 per day and got 2000" -> intent "record_work", duration: 4, unit: "days", rate_per_unit: 700, amount: 2000).
   - "record_payment": cash/UPI/bank wage payment received only.
   - "record_agreement": agreeing on a daily/hourly/shift/task wage rate only.
   - "record_advance": taking advance money before wage settlement (e.g., "Naale Ravi contractor hattira 500 advance tagondiddini" -> intent "record_advance", amount: 500, event_date: "${tomorrowDate}").
   - "record_deduction": money deducted/cut by employer for tools, absence, materials, etc.
   - "record_promise": employer promised to pay an amount on a future date.
   - "correct_entry": worker explicitly correcting a previously logged entry (e.g., changing 5 days to 6 days).
   - "navigate_or_filter": worker wants to open a screen (/dashboard, /voice, /graph, /wages, /missing-links, /assistant, /reports, /profile), switch a date/status filter, view wage history, open missing links, open memory graph, open profile/settings, or locate/trigger an export/share button (e.g., "Open missing links", "Show my wage history for last month", "Open my memory graph", "Export last month's PDF", "Show unpaid jobs").
   - "query_account": worker asking a factual question about their recorded account, workdays, payments, advances, deductions, promises, balances, or missing links (e.g., "How much money should I receive?", "What is my balance with Ravi?", "Ravi eshtu duddu kottidare?", "रवि के साथ मेरा बकाया कितना है?").
4. "confidence": "high", "medium", or "low" based on clarity and completeness of critical fields.
5. "clarification_question":
   - NEVER guess or invent missing numbers, rates, employers, or dates!
   - Whenever critical details for a record_* intent are missing or ambiguous (e.g., missing date, missing amount, missing duration/unit, or missing employer name), leave that field strictly null AND populate "clarification_question" with a concise, friendly question in ${langLabel}.
   - Set to null ONLY when all critical details for the intent are explicitly clear (or for clear navigate_or_filter / query_account commands).
6. "extracted_event":
   - FAITHFUL ENTITY PRESERVATION FOR FUZZY MATCHING: Keep "employer_name" and "worksite_name" strictly faithful to what the worker actually said (e.g., if the worker says "Ravi", output "Ravi" — do NOT auto-rewrite it to "Ravi - Construction Site A"; if the worker says "Ravi contractor", output "Ravi Contractor"; if spoken in Kannada/Hindi/Tamil/Telugu/Marathi script for a Latin-named existing employer like "ರವಿ ಕಾಂಟ್ರಾಕ್ಟರ್" or "रवि कॉन्ट्रैक्टर", write its faithful Latin transliteration "Ravi Contractor" without expanding site suffixes so client fuzzy matching prompts "Link this record to existing employer 'Ravi'?").
   - job_title: spoken task/work type (e.g., Plastering, Foundation, Cleaning, Painting), or null if not mentioned.
   - duration: numeric count worked, or null if not explicitly stated.
   - unit: strictly one of "days", "hours", "shifts", "tasks", or null.
   - amount: numeric INR amount for payment/advance/deduction/promise (or payment received alongside work), or null if not explicitly stated.
   - rate_per_unit: numeric INR rate per day/hour/shift/task if explicitly stated, or null.
   - currency: always "INR".
   - event_date: resolve explicit or relative dates to YYYY-MM-DD relative to ${referenceDate}:
     * Today ("today", "ivattu", "aaj", "indru", "eeroju", "आज", "ಇವತ್ತು") -> ${referenceDate}
     * Yesterday ("yesterday", "ninne", "kal" with past tense, "netru", "ninna", "ನಿನ್ನೆ", "कल किया/मिला") -> ${yesterdayDate}
     * Tomorrow ("tomorrow", "naale", "kal" with future tense, "naalai", "repu", "udya", "ನಾಳೆ", "ನಾಳೆ ... ತಗೊಂಡಿದ್ದೀನಿ" -> if "naale" appears literally as tomorrow) -> ${tomorrowDate}
     * If NO date or relative day word was spoken, return strictly null (DO NOT invent ${referenceDate}!) and ask in clarification_question.
   - notes: concise 1-sentence summary in ${langLabel} preserving payment mode (cash/UPI/bank) or deduction reason if mentioned. For "navigate_or_filter" or "query_account", leave entity/numeric fields null and set notes to "".
7. "ui_action":
   - "target_route": Strictly one of "/dashboard", "/voice", "/graph", "/wages", "/missing-links", "/assistant", "/reports", "/profile", or null:
     * Use null when intent is record_* or correct_entry so the Confirmation Modal opens right on the current screen.
     * Use "/missing-links" when the worker asks to open missing links, alerts, overdue items, or incomplete records.
     * For "query_account", use null so the Live Voice Assistant answers directly inline without interrupting the worker's current view (UNLESS the worker explicitly asks to open the Ask Sakshi chat screen, in which case use "/assistant").
   - "filter_preset": Strictly one of "all", "this_month", "last_month", "unpaid_only", or null.
   - "highlight_element_id": Choose matching interactive button ID when the worker asks to trigger or locate an action, otherwise null:
     * "btn-export-pdf" (export/print/save PDF report)
     * "btn-export-csv" (export CSV / spreadsheet / Excel)
     * "btn-share-link" (share link / consent link)
     * "btn-add-wage" (add missing wage rate)
     * "btn-log-payment" (log payment button on wages)
     * "btn-tap-to-speak" (how to record on dashboard)
     * "btn-save-profile" (save profile settings)
8. "spoken_response": REQUIRED. A warm, natural, respectful 1–3 sentence response written STRICTLY in ${langLabel} (native script, plain spoken prose easy for speechSynthesis, NO markdown symbols like ** or #).
   - For "record_*" / "correct_entry": briefly summarize what was captured and ask the worker to review and tap Confirm & Save (mentioning any missing detail from clarification_question if present).
   - For "navigate_or_filter": politely confirm the opened screen, active filter, and any highlighted button.
   - For "query_account": answer the worker's question DIRECTLY using ONLY the READ-ONLY CONFIRMED WORKER LEDGER SUMMARY above! Cite exact dates, employer names, and ₹ amounts. NEVER fabricate records or guess unrecorded wages. Always frame unpaid balances respectfully as worker-reported "Calculated Recorded Balance" (never "proven unpaid wages"). If the requested employer, date, or info is NOT present in the confirmed ledger JSON, state clearly in ${langLabel}: "${noInfoPhrase}".`;

  const parts: Array<
    { inlineData: { mimeType: string; data: string } } | { text: string }
  > = [];

  if (audioBase64) {
    const cleanMime = (mimeType || 'audio/webm').split(';')[0];
    parts.push({
      inlineData: {
        mimeType: cleanMime,
        data: audioBase64,
      },
    });
    parts.push({ text: instructionText });
  } else {
    parts.push({
      text: `${instructionText}\n\nWorker spoken/typed input:\n"""\n${cleanProvidedText}\n"""`,
    });
  }

  const resp = await generateWithRetry(
    ai,
    options.liveFastMode ? 'gemini-3.1-flash-lite' : 'gemini-4-hydrogen',
    options.liveFastMode ? 'gemini-4-hydrogen' : 'gemini-3.1-flash-lite',
    {
      contents: { parts },
      fastFailover: Boolean(options.liveFastMode),
      config: {
        ...(options.liveFastMode
          ? {
              temperature: 0.1,
              maxOutputTokens: 350,
            }
          : {
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            }),
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            transcript: {
              type: Type.STRING,
              description: 'Exact faithful transcription of what was spoken or entered.',
            },
            detected_language: {
              type: Type.STRING,
              enum: ['kn', 'hi', 'ta', 'te', 'mr', 'en', 'mixed'],
              description: 'Detected language of speech or text.',
            },
            intent: {
              type: Type.STRING,
              enum: [
                'record_work',
                'record_payment',
                'record_agreement',
                'record_advance',
                'record_deduction',
                'record_promise',
                'correct_entry',
                'navigate_or_filter',
                'query_account',
              ],
              description: 'Classified worker intent.',
            },
            confidence: {
              type: Type.STRING,
              enum: ['high', 'medium', 'low'],
              description: 'Extraction confidence level.',
            },
            clarification_question: {
              type: Type.STRING,
              nullable: true,
              description:
                'Clarifying question in active UI language whenever critical details are missing or ambiguous; null only if clear.',
            },
            extracted_event: {
              type: Type.OBJECT,
              nullable: options.liveFastMode ? true : false,
              properties: {
                employer_name: { type: Type.STRING, nullable: true },
                worksite_name: { type: Type.STRING, nullable: true },
                job_title: { type: Type.STRING, nullable: true },
                duration: { type: Type.NUMBER, nullable: true },
                unit: {
                  type: Type.STRING,
                  enum: ['days', 'hours', 'shifts', 'tasks'],
                  nullable: true,
                },
                amount: { type: Type.NUMBER, nullable: true },
                rate_per_unit: { type: Type.NUMBER, nullable: true },
                currency: { type: Type.STRING, enum: ['INR'] },
                event_date: {
                  type: Type.STRING,
                  nullable: true,
                  description: 'YYYY-MM-DD or null when unspecified',
                },
                notes: { type: Type.STRING },
              },
              required: ['currency', 'notes'],
            },
            ui_action: {
              type: Type.OBJECT,
              properties: {
                target_route: {
                  type: Type.STRING,
                  enum: [
                    '/dashboard',
                    '/voice',
                    '/graph',
                    '/wages',
                    '/missing-links',
                    '/assistant',
                    '/reports',
                    '/profile',
                  ],
                  nullable: true,
                },
                filter_preset: {
                  type: Type.STRING,
                  enum: ['all', 'this_month', 'last_month', 'unpaid_only'],
                  nullable: true,
                },
                highlight_element_id: {
                  type: Type.STRING,
                  nullable: true,
                },
              },
              required: ['target_route', 'filter_preset', 'highlight_element_id'],
            },
            spoken_response: {
              type: Type.STRING,
              description:
                'Natural, respectful response written strictly in the worker active UI language.',
            },
          },
          required: [
            'transcript',
            'detected_language',
            'intent',
            'confidence',
            'clarification_question',
            'extracted_event',
            'ui_action',
            'spoken_response',
          ],
        },
      },
    }
  );

  const parsed = JSON.parse((resp.text || '{}').trim());
  if (!parsed.extracted_event) {
    parsed.extracted_event = {
      employer_name: null,
      worksite_name: null,
      job_title: null,
      duration: null,
      unit: null,
      amount: null,
      rate_per_unit: null,
      currency: 'INR',
      event_date: null,
      notes: '',
    };
  }
  return { status: 200 as const, payload: parsed };
}

app.post('/api/voice/transcribe-and-extract', async (req, res) => {
  try {
    const result = await runMultilingualAudioExtraction(req.body as UnifiedVoiceRequestBody);
    res.status(result.status).json(result.payload);
  } catch (err) {
    console.error('[SAKSHI /api/voice/transcribe-and-extract]', err);
    const { status, message } = getFriendlyApiError(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/voice/navigate-and-extract', async (req, res) => {
  try {
    const result = await runMultilingualAudioExtraction(req.body as UnifiedVoiceRequestBody, {
      liveFastMode: true,
    });
    res.status(result.status).json(result.payload);
  } catch (err) {
    console.error('[SAKSHI /api/voice/navigate-and-extract]', err);
    const { status, message } = getFriendlyApiError(err);
    res.status(status).json({ error: message });
  }
});

// 1b. Bulletproof Flat-Schema Live Floating Voice Assistant Endpoint (/api/voice/live-turn)
// Strictly flat top-level JSON schema, zero thinking delay, 8-second timeout guard, and native multimodal audio input
app.post('/api/voice/live-turn', async (req, res) => {
  try {
    const {
      audioBase64,
      mimeType,
      transcript: providedTranscript,
      language = 'en',
      currentRoute = '/dashboard',
      todayDate,
      existingEmployers = [],
      existingWorksites = [],
      ledgerSummary,
      workerContext,
      systemInstruction: providedSystemInstruction,
      conversationHistory = [],
      voiceIntentMemory = [],
    } = req.body as UnifiedVoiceRequestBody;

    const cleanProvidedText = (providedTranscript || '').trim();
    if (!audioBase64 && !cleanProvidedText) {
      res.status(400).json({ error: 'No audio or text provided.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({ error: 'GEMINI_API_KEY_MISSING', demoMode: true });
      return;
    }
    const referenceDate = todayDate || '2026-11-28';
    const yesterdayDate = shiftIsoDate(referenceDate, -1);
    const tomorrowDate = shiftIsoDate(referenceDate, 1);
    const langLabel = LANGUAGE_LABELS[language] || 'English';
    const noInfoPhrase = NO_INFO_PHRASES[language] || NO_INFO_PHRASES.en;

    const recentTurns = conversationHistory
      .slice(-4)
      .map((m) => `${m.role === 'user' ? 'W' : 'S'}:${m.text}`)
      .join(' | ');

    const fewShotMemory = voiceIntentMemory
      .slice(0, 5)
      .map(
        (m) =>
          `"${m.utterance}"->${m.resolved_intent}${m.target_route ? `(${m.target_route})` : ''}${m.employer_nickname ? `[${m.employer_nickname}]` : ''}`
      )
      .join('; ');

    const contextPayload = workerContext
      ? JSON.stringify(workerContext)
      : buildCompactLedgerJson(ledgerSummary);

    const resolvedSystemInstruction =
      (providedSystemInstruction || '').trim() ||
      `You are SAKSHI, a helpful conversational voice assistant for India's informal workforce (${langLabel}).
Date:${referenceDate}(Yest:${yesterdayDate},Tom:${tomorrowDate}) CurrentRoute:${currentRoute}
Employers:${JSON.stringify(existingEmployers)} Sites:${JSON.stringify(existingWorksites)}
${contextPayload ? `WORKER_CONTEXT:${contextPayload}\n` : ''}${fewShotMemory ? `Memory:${fewShotMemory}\n` : ''}${recentTurns ? `Recent:${recentTurns}\n` : ''}STRICT DECISION RULES (Return FLAT JSON only):
1. ANSWER QUESTIONS FIRST (intent:"ANSWER_QUESTION", target_route:"NONE"): Whenever user asks about pending balance, earnings, workdays, an employer/contractor, overdue payments, profile info, or how to use SAKSHI, answer directly from WORKER_CONTEXT with exact ₹ and names (use "Calculated Recorded Balance", never "proven"). If missing, honestly say "${noInfoPhrase}" and offer to record it.
2. OPEN PAGES ONLY WHEN EXPLICITLY ASKED (intent:"NAVIGATE_PAGE"): Set target_route ("/dashboard","/voice","/missing-links","/graph","/wages","/reports","/profile") ONLY when user explicitly asks to open/go to/view a page (e.g. "Open missing links","Go to wage history","Open my profile","Show memory graph","Open reports"). Still speak a helpful confirmation in spoken_reply.
3. RECORD ENTRIES (intent:"RECORD_ENTRY", target_route:"NONE"): Populate entry_type, employer_name, amount, duration_days, rate_per_day, event_date.
4. STOP IMMEDIATELY (intent:"STOP_SESSION", target_route:"NONE"): On stop/end/close/exit/bye/that's all/ನಿಲ್ಲಿಸು/ಸಾಕು/ಬಂದ್ ಮಾಡು/ಮುಗಿಸು/रुको/बंद करो/बस/खत्म करो/நிறுத்து/போதும்/ఆపు/చాలు/थांब/बंद कर/पुरे, say a warm goodbye.
- spoken_reply: 1-2 short natural spoken sentences strictly in ${langLabel}.`;

    const parts: Array<
      { inlineData: { mimeType: string; data: string } } | { text: string }
    > = [];
    if (audioBase64) {
      const cleanMime = (mimeType || 'audio/webm').split(';')[0];
      parts.push({ inlineData: { mimeType: cleanMime, data: audioBase64 } });
      parts.push({
        text: `Listen to the worker's ${langLabel} audio, transcribe it faithfully into "transcript", follow the systemInstruction decision rules, and return FLAT JSON only.`,
      });
    } else {
      parts.push({
        text: `Worker said (${langLabel}):\n"""\n${cleanProvidedText}\n"""\nFollow the systemInstruction decision rules and return FLAT JSON only.`,
      });
    }

    const geminiPromise = generateWithRetry(ai, 'gemini-3.1-flash-lite', 'gemini-4-hydrogen', {
      contents: { parts },
      fastFailover: true,
      config: {
        systemInstruction: resolvedSystemInstruction,
        temperature: 0.2,
        maxOutputTokens: 340,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            intent: {
              type: Type.STRING,
              enum: ['ANSWER_QUESTION', 'NAVIGATE_PAGE', 'RECORD_ENTRY', 'STOP_SESSION'],
            },
            target_route: {
              type: Type.STRING,
              enum: [
                '/dashboard',
                '/voice',
                '/missing-links',
                '/graph',
                '/wages',
                '/assistant',
                '/reports',
                '/profile',
                'NONE',
              ],
            },
            filter_preset: {
              type: Type.STRING,
              enum: ['all', 'this_month', 'last_month', 'unpaid_only', 'NONE'],
            },
            highlight_element_id: {
              type: Type.STRING,
              enum: [
                'btn-share-link',
                'btn-export-pdf',
                'btn-export-csv',
                'btn-add-wage',
                'btn-log-payment',
                'btn-tap-to-speak',
                'btn-save-profile',
                'NONE',
              ],
            },
            spoken_reply: { type: Type.STRING },
            transcript: { type: Type.STRING },
            entry_type: {
              type: Type.STRING,
              enum: ['work', 'payment', 'advance', 'deduction', 'promise', 'agreement', 'NONE'],
            },
            employer_name: { type: Type.STRING },
            amount: { type: Type.NUMBER },
            duration_days: { type: Type.NUMBER },
            rate_per_day: { type: Type.NUMBER },
            event_date: { type: Type.STRING },
          },
          required: [
            'intent',
            'target_route',
            'filter_preset',
            'highlight_element_id',
            'spoken_reply',
            'transcript',
            'entry_type',
            'employer_name',
            'amount',
            'duration_days',
            'rate_per_day',
            'event_date',
          ],
        },
      },
    });

    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('VOICE_TIMEOUT')), 7800);
    });

    const resp = await Promise.race([geminiPromise, timeoutPromise]);
    const parsed = JSON.parse((resp.text || '{}').trim());
    res.status(200).json(parsed);
  } catch (err) {
    console.error('[SAKSHI /api/voice/live-turn]', err);
    if (err instanceof Error && err.message === 'VOICE_TIMEOUT') {
      res.status(504).json({ error: 'Voice request timed out. Please try again.' });
      return;
    }
    const { status, message } = getFriendlyApiError(err);
    res.status(status).json({ error: message });
  }
});

// 2. Grounded Conversational Memory Retrieval (Strictly read-only confirmed ledger JSON context)
app.post('/api/assistant/query', async (req, res) => {
  try {
    const {
      question: providedQuestion,
      audioBase64,
      mimeType,
      language = 'en',
      ledgerSummary,
      history = [],
    } = req.body as {
      question?: string;
      audioBase64?: string;
      mimeType?: string;
      language?: 'en' | 'kn' | 'hi' | 'ta' | 'te' | 'mr';
      ledgerSummary: Record<string, unknown>;
      history?: Array<{ role: 'user' | 'assistant'; text: string }>;
    };

    const cleanProvidedQuestion = (providedQuestion || '').trim();
    if (!audioBase64 && !cleanProvidedQuestion) {
      res.status(400).json({ error: 'Please ask a question by voice or text.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({ error: 'GEMINI_API_KEY_MISSING', demoMode: true });
      return;
    }
    const langName = LANGUAGE_LABELS[language] || 'English';
    const noInfoPhrase = NO_INFO_PHRASES[language] || NO_INFO_PHRASES.en;

    const recentHistory = history
      .slice(-6)
      .map((m) => `${m.role === 'user' ? 'Worker' : 'SAKSHI'}: ${m.text}`)
      .join('\n');

    const systemInstruction = `You are SAKSHI, a respectful, trustworthy personal work-ledger memory assistant for India's informal workforce.
Reference current date: 2026-11-28.
Follow these strict grounding rules on EVERY reply:
1. Language & Tone: Respond strictly in ${langName} using simple, respectful, everyday wording that is easy to read and sounds natural when read aloud by Text-to-Speech. Never mix in unrelated languages and avoid markdown bold (**), tables, or complex jargon.
2. Exact Citations Only: Use ONLY the worker's read-only CONFIRMED records provided in the JSON context (profile, employers, jobs, confirmed_work_events, confirmed_payments, confirmed_advances, confirmed_deductions, confirmed_promises, confirmed_wage_agreements, deterministic_wage_summaries, recent_corrections, and missing_links_alerts). Cite exact dates (YYYY-MM-DD), employer names, job titles, and amounts in ₹ from those records.
3. Strict Non-Hallucination & Missing-Information Rule: NEVER fabricate records, never assume rates from another job, and never guess unrecorded wages. If the employer, job, date, payment, profile field, or information the worker asks about is NOT present (or is empty) in the provided JSON context, state clearly in ${langName}: "${noInfoPhrase}" (and do not invent any figures).
4. Responsible Wage Framing: NEVER label unpaid balances as "proven unpaid wages" or make accusations. Always frame unpaid balances as "Calculated Recorded Balance (Worker-Reported)" (or its respectful everyday equivalent in ${langName}). Clearly mention when a job is marked "MISSING WAGE INFORMATION", has a disputed deduction, an unlinked advance/payment, an overdue payment promise, or an overdue unpaid balance (>14 days).
5. Clarity: Keep answers concise (3–6 clear lines or simple dash bullets with ₹ amounts).`;

    const contextBlock = `READ-ONLY CONFIRMED WORKER LEDGER JSON (Authoritative Source of Truth):
${JSON.stringify(ledgerSummary, null, 2)}
${recentHistory ? `\nRECENT CONVERSATION:\n${recentHistory}\n` : ''}`;

    // Single-pass multimodal voice question + grounded answer when audioBase64 is provided
    if (audioBase64 && !cleanProvidedQuestion) {
      const cleanMime = (mimeType || 'audio/webm').split(';')[0];
      const audioResp = await generateWithRetry(
        ai,
        'gemini-4-hydrogen',
        'gemini-3.1-flash-lite',
        {
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: cleanMime,
                  data: audioBase64,
                },
              },
              {
                text: `${contextBlock}\nListen to the worker's spoken audio question (which may be in Kannada, Hindi, Tamil, Telugu, Marathi, English, or mixed code-switched speech). Return JSON with:\n- "question": exact faithful transcription of what the worker asked\n- "answer": your grounded response strictly in ${langName} following all system instructions.`,
              },
            ],
          },
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                question: {
                  type: Type.STRING,
                  description: 'Exact transcription of the worker spoken question.',
                },
                answer: {
                  type: Type.STRING,
                  description: 'Grounded response in the selected language citing only confirmed ledger records.',
                },
              },
              required: ['question', 'answer'],
            },
          },
        }
      );

      const parsed = JSON.parse((audioResp.text || '{}').trim()) as {
        question?: string;
        answer?: string;
      };
      const transcribedQuestion = (parsed.question || '').trim();
      const groundedAnswer = (parsed.answer || '').trim();
      if (!transcribedQuestion) {
        res.status(400).json({ error: 'Could not hear a clear question. Please try speaking again.' });
        return;
      }

      res.json({
        question: transcribedQuestion,
        answer: groundedAnswer || noInfoPhrase,
      });
      return;
    }

    // Text question grounded directly in the serialized confirmed records JSON
    const textResp = await generateWithRetry(
      ai,
      'gemini-4-hydrogen',
      'gemini-3.1-flash-lite',
      {
        contents: `${contextBlock}\nWORKER QUESTION:\n${cleanProvidedQuestion}`,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      }
    );

    res.json({
      question: cleanProvidedQuestion,
      answer: (textResp.text || '').trim() || noInfoPhrase,
    });
  } catch (err) {
    console.error('[SAKSHI /api/assistant/query]', err);
    const { status, message } = getFriendlyApiError(err);
    res.status(status).json({ error: message });
  }
});

// 3. Text-to-Speech Readout for low-literacy accessibility
app.post('/api/voice/tts', async (req, res) => {
  try {
    const { text, language = 'en' } = req.body as { text?: string; language?: string };
    const cleanText = (text || '').trim().slice(0, 600);
    if (!cleanText) {
      res.status(400).json({ error: 'Text is required for speech playback.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({ error: 'GEMINI_API_KEY_MISSING', demoMode: true });
      return;
    }
    const langStyleName = LANGUAGE_LABELS[language] || 'Indian English';
    const style = `Warm, clear, steady ${langStyleName} voice speaking respectfully to a worker`;

    const resp = await ai.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: cleanText,
              speechMetadata: { style },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' },
          },
        },
      },
    });

    const base64Audio = resp.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      res.status(500).json({ error: 'No audio returned from speech synthesizer.' });
      return;
    }

    res.json({ audioBase64: base64Audio, mimeType: 'audio/wav' });
  } catch (err) {
    console.error('[SAKSHI /api/voice/tts]', err);
    const { status, message } = getFriendlyApiError(err);
    res.status(status).json({ error: message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    // HMR is disabled in this environment; serve a clean no-WebSocket @vite/client shim
    // so CSS injection (updateStyle/removeStyle) and module transforms work with zero WebSocket errors.
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url) {
  return url;
}
export class ErrorOverlay extends HTMLElement {}
`);
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    const modeLabel = getServerGeminiApiKey()
      ? 'Live Gemini AI enabled'
      : 'API key not set — running in local demo mode';
    console.log(`SAKSHI server running on http://0.0.0.0:${PORT} (${modeLabel})`);
  });
}

startServer();
