import { useEffect, useState } from 'react';
import type {
  ExtractedEventDraft,
  GlobalReconciliation,
  LanguageCode,
  LedgerDatabase,
  LedgerEventType,
  VoiceExtractionResponse,
  VoiceFilterPreset,
  VoiceIntent,
  VoiceRoute,
} from '../types/ledger';
import type {
  FlatEntryType,
  FlatFilterPreset,
  FlatLiveVoiceResponse,
  FlatTargetRoute,
  SerializedWorkerVoiceContext,
} from './voiceEngine';

export const LOCAL_DEMO_MODE_BANNER = 'API key not set — running in local demo mode';

const PLACEHOLDER_KEYS = new Set([
  '',
  'your_gemini_api_key_here',
  'MY_GEMINI_API_KEY',
  'undefined',
  'null',
]);

export function getClientGeminiApiKey(): string {
  try {
    const viteEnv =
      (typeof import.meta !== 'undefined' &&
        (import.meta as unknown as { env?: Record<string, string | undefined> }).env) ||
      {};
    const procEnv = (typeof process !== 'undefined' && process.env) || {};
    const raw = (viteEnv.VITE_GEMINI_API_KEY || procEnv.GEMINI_API_KEY || '').trim();
    if (!raw || PLACEHOLDER_KEYS.has(raw)) return '';
    return raw;
  } catch {
    return '';
  }
}

let aiModeResolved = Boolean(getClientGeminiApiKey());
let aiConfiguredState = Boolean(getClientGeminiApiKey());
let probePromise: Promise<boolean> | null = null;
const listeners = new Set<(isDemo: boolean) => void>();

function notifyAiModeListeners() {
  const isDemo = !aiConfiguredState;
  listeners.forEach((fn) => fn(isDemo));
}

export function isLocalDemoModeActive(): boolean {
  if (getClientGeminiApiKey()) return false;
  if (!aiModeResolved) return false;
  return !aiConfiguredState;
}

export function markLocalDemoMode(): void {
  aiModeResolved = true;
  aiConfiguredState = false;
  notifyAiModeListeners();
}

export async function ensureAiAvailabilityChecked(): Promise<boolean> {
  if (getClientGeminiApiKey()) {
    aiModeResolved = true;
    aiConfiguredState = true;
    return true;
  }
  if (aiModeResolved) {
    return aiConfiguredState;
  }
  if (!probePromise) {
    probePromise = (async () => {
      try {
        if (typeof fetch === 'undefined') {
          aiConfiguredState = false;
          aiModeResolved = true;
          notifyAiModeListeners();
          return false;
        }
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer =
          controller && typeof window !== 'undefined'
            ? window.setTimeout(() => controller.abort(), 2500)
            : null;
        try {
          const resp = await fetch('/api/health', {
            method: 'GET',
            signal: controller?.signal,
          });
          if (!resp.ok) {
            aiConfiguredState = false;
          } else {
            const data = (await resp.json().catch(() => ({}))) as {
              aiConfigured?: boolean;
              demoMode?: boolean;
            };
            aiConfiguredState = Boolean(data.aiConfigured) && !data.demoMode;
          }
        } finally {
          if (timer !== null && typeof window !== 'undefined') {
            window.clearTimeout(timer);
          }
        }
      } catch {
        aiConfiguredState = false;
      }
      aiModeResolved = true;
      notifyAiModeListeners();
      return aiConfiguredState;
    })();
  }
  return probePromise;
}

export function useLocalDemoMode(): {
  isLocalDemoMode: boolean;
  isCheckingAiMode: boolean;
} {
  const [isDemo, setIsDemo] = useState<boolean>(() =>
    aiModeResolved ? !aiConfiguredState : false
  );
  const [isChecking, setIsChecking] = useState<boolean>(() => !aiModeResolved);

  useEffect(() => {
    let active = true;
    const onUpdate = (nextDemo: boolean) => {
      if (active) {
        setIsDemo(nextDemo);
        setIsChecking(false);
      }
    };
    listeners.add(onUpdate);
    void ensureAiAvailabilityChecked().then((configured) => {
      if (active) {
        setIsDemo(!configured);
        setIsChecking(false);
      }
    });
    return () => {
      active = false;
      listeners.delete(onUpdate);
    };
  }, []);

  return { isLocalDemoMode: isDemo, isCheckingAiMode: isChecking };
}

const STOP_PATTERN =
  /^(?:stop|end|close|exit|bye|goodbye|cancel|that'?s\s+all|stop\s+listening|end\s+session|ನಿಲ್ಲಿಸು|ನಿಲ್ಲಿಸಿ|ಸಾಕು|ಬಂದ್\s*ಮಾಡು|ಬಂದ್\s*ಮಾಡಿ|ಮುಗಿಸು|ಮುಚ್ಚಿ|रुको|बंद\s*करो|बस|खत्म\s*करो|अलविदा|நிறுத்து|போதும்|மூடு|ఆపు|చాలు|మూసివేయి|थांब|थांबवा|बंद\s*कर|बंद\s*करा|पुरे)[\s.!?।]*$/i;

const SPOKEN_NUMBERS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  half: 0.5,
};

function detectNavigationTarget(text: string): {
  route: FlatTargetRoute;
  filterPreset: FlatFilterPreset;
  highlightId: string;
  label: string;
} | null {
  const lower = text.toLowerCase();

  let filterPreset: FlatFilterPreset = 'NONE';
  if (/(last\s+month|kaleda\s+tingal|ಕಳೆದ\s+ತಿಂಗಳ|पिछले\s+महीने|கடந்த\s+மாதம்)/i.test(lower)) {
    filterPreset = 'last_month';
  } else if (/(this\s+month|ee\s+tingal|ಈ\s+ತಿಂಗಳ|इस\s+महीने)/i.test(lower)) {
    filterPreset = 'this_month';
  } else if (/(unpaid|pending\s+only|ಬಾಕಿ\s+ಮಾತ್ರ)/i.test(lower)) {
    filterPreset = 'unpaid_only';
  }

  const wantsNavVerb =
    /(open|go\s+to|show|navigate|take\s+me|view|switch\s+to|export|download|share|ತೆರೆ|ತೋರಿಸು|ಹೋಗು|खोलो|दिखाओ|जाओ|तपासा|திற|காட்டு|తెరువు|చూపించు|उघडा|दाखवा)/i.test(
      lower
    );

  // Specific screen patterns
  if (
    /(missing\s*links?|alerts?|incomplete|ಮಿಸ್ಸಿಂಗ್\s*ಲಿಂಕ್|मिसिंग\s*लिंक|अधूरा|अपूर्ण)/i.test(
      lower
    )
  ) {
    return {
      route: '/missing-links',
      filterPreset,
      highlightId: 'NONE',
      label: 'Missing Links',
    };
  }

  if (
    /(memory\s*graph|\bgraph\b|connections?|network|ಮೆಮೊರಿ\s*ಗ್ರಾಫ್|ಗ್ರಾಫ್|मेमोरी\s*ग्राफ|ग्राफ)/i.test(
      lower
    )
  ) {
    return {
      route: '/graph',
      filterPreset,
      highlightId: 'NONE',
      label: 'Memory Graph',
    };
  }

  if (
    /(reports?|export|pdf|csv|statement|share\s*link|ರಿಪೋರ್ಟ್|रिपोर्ट)/i.test(lower) &&
    (wantsNavVerb || /(pdf|csv|reports?|export)/i.test(lower))
  ) {
    const highlightId = /csv|excel|spreadsheet/i.test(lower)
      ? 'btn-export-csv'
      : /share|link|consent/i.test(lower)
        ? 'btn-share-link'
        : /pdf|export|print|download/i.test(lower)
          ? 'btn-export-pdf'
          : 'NONE';
    return {
      route: '/reports',
      filterPreset,
      highlightId,
      label: 'Reports & Export',
    };
  }

  if (
    /(wage\s*intelligence|wage\s*history|wages\b|sambala|ವೇತನ|ಸಂಬಳ|वेतन|पगार)/i.test(lower) &&
    (wantsNavVerb || filterPreset !== 'NONE')
  ) {
    return {
      route: '/wages',
      filterPreset,
      highlightId: /log\s*payment/i.test(lower)
        ? 'btn-log-payment'
        : /add\s*wage/i.test(lower)
          ? 'btn-add-wage'
          : 'NONE',
      label: 'Wage Intelligence',
    };
  }

  if (/(profile|settings|account\s*details|ಪ್ರೊಫೈಲ್|प्रोफ़ाइल|प्रोफाइल)/i.test(lower) && wantsNavVerb) {
    return {
      route: '/profile',
      filterPreset,
      highlightId: 'NONE',
      label: 'Profile',
    };
  }

  if (/(voice\s*studio|recorder|ವಾಯ್ಸ್\s*ಸ್ಟುಡಿಯೋ|वॉइस\s*स्टूडियो)/i.test(lower)) {
    return {
      route: '/voice',
      filterPreset,
      highlightId: 'NONE',
      label: 'Voice Studio',
    };
  }

  if (/(assistant|ask\s*sakshi|chat)/i.test(lower) && wantsNavVerb) {
    return {
      route: '/assistant',
      filterPreset,
      highlightId: 'NONE',
      label: 'Memory Assistant',
    };
  }

  if (/(dashboard|\bhome\b|main\s*screen|ಡ್ಯಾಶ್‌ಬೋರ್ಡ್|डैशबोर्ड|ಮುಖಪುಟ)/i.test(lower) && wantsNavVerb) {
    return {
      route: '/dashboard',
      filterPreset,
      highlightId: 'NONE',
      label: 'Dashboard',
    };
  }

  return null;
}

function localizedReply(
  language: LanguageCode,
  templates: Record<LanguageCode, string>
): string {
  return templates[language] || templates.en;
}

function formatQuestionAnswer(
  text: string,
  language: LanguageCode,
  ctx: SerializedWorkerVoiceContext
): string {
  const lower = text.toLowerCase();
  const { deterministicTotals: tot, employerBreakdown, workerProfile, missingLinksAndAlerts } = ctx;

  // Check if user asks about a specific recorded employer
  const matchedEmployer = employerBreakdown.find((e) => {
    const firstWord = e.employer.toLowerCase().split(/\s+/)[0];
    return lower.includes(e.employer.toLowerCase()) || (firstWord.length >= 3 && lower.includes(firstWord));
  });

  if (matchedEmployer) {
    return localizedReply(language, {
      en: `${workerProfile.name}, with ${matchedEmployer.employer}, your Calculated Recorded Balance is ₹${matchedEmployer.pendingBalance} (${matchedEmployer.daysWorked} workdays, ₹${matchedEmployer.expectedWages} expected wages, ₹${matchedEmployer.amountPaid} paid).`,
      kn: `${workerProfile.name} ಅವರೇ, ${matchedEmployer.employer} ಅವರಿಂದ ನಿಮ್ಮ ಲೆಕ್ಕದ ಪ್ರಕಾರ ₹${matchedEmployer.pendingBalance} ಬಾಕಿ ಇದೆ (${matchedEmployer.daysWorked} ದಿನ ಕೆಲಸ, ₹${matchedEmployer.amountPaid} ಪಾವತಿಯಾಗಿದೆ).`,
      hi: `${workerProfile.name}, ${matchedEmployer.employer} से आपका रिकॉर्ड किया गया बकाया ₹${matchedEmployer.pendingBalance} है (${matchedEmployer.daysWorked} दिन काम, ₹${matchedEmployer.amountPaid} भुगतान हुआ)।`,
      ta: `${workerProfile.name}, ${matchedEmployer.employer} மூலம் உங்கள் கணக்கிடப்பட்ட நிலுவை ₹${matchedEmployer.pendingBalance} ஆகும் (${matchedEmployer.daysWorked} நாட்கள், ₹${matchedEmployer.amountPaid} பெறப்பட்டது).`,
      te: `${workerProfile.name}, ${matchedEmployer.employer} వద్ద మీ నమోదైన బ్యాలెన్స్ ₹${matchedEmployer.pendingBalance} (${matchedEmployer.daysWorked} రోజుల పని, ₹${matchedEmployer.amountPaid} చెల్లించబడింది).`,
      mr: `${workerProfile.name}, ${matchedEmployer.employer} कडून तुमची नोंदवलेली थकबाकी ₹${matchedEmployer.pendingBalance} आहे (${matchedEmployer.daysWorked} दिवस काम, ₹${matchedEmployer.amountPaid} मिळाले).`,
    });
  }

  // Check if user asks about days worked
  if (/(how\s+many\s+days|workdays|days\s+worked|ಎಷ್ಟು\s+ದಿನ|कितने\s+दिन|எத்தனை\s+நாள்|ఎన్ని\s+రోజులు|किती\s+दिवस)/i.test(lower)) {
    return localizedReply(language, {
      en: `${workerProfile.name}, you have ${tot.totalWorkdays} confirmed workdays recorded across ${tot.totalJobs} jobs, with a Calculated Recorded Balance of ₹${tot.calculatedPendingBalance}.`,
      kn: `${workerProfile.name} ಅವರೇ, ನಿಮ್ಮಲ್ಲಿ ${tot.totalJobs} ಕೆಲಸಗಳಲ್ಲಿ ಒಟ್ಟು ${tot.totalWorkdays} ದೃಢೀಕೃತ ಕೆಲಸದ ದಿನಗಳು ದಾಖಲಾಗಿವೆ. ಬಾಕಿ ಮೊತ್ತ ₹${tot.calculatedPendingBalance}.`,
      hi: `${workerProfile.name}, आपके ${tot.totalJobs} कामों में कुल ${tot.totalWorkdays} कार्यदिवस दर्ज हैं और कुल बकाया ₹${tot.calculatedPendingBalance} है।`,
      ta: `${workerProfile.name}, உங்கள் ${tot.totalJobs} பணிகளில் மொத்தம் ${tot.totalWorkdays} வேலை நாட்கள் பதிவாகியுள்ளன. நிலுவை ₹${tot.calculatedPendingBalance}.`,
      te: `${workerProfile.name}, మీ ${tot.totalJobs} పనులలో మొత్తం ${tot.totalWorkdays} పని దినాలు నమోదయ్యాయి. బ్యాలెన్స్ ₹${tot.calculatedPendingBalance}.`,
      mr: `${workerProfile.name}, तुमच्या ${tot.totalJobs} कामांमध्ये एकूण ${tot.totalWorkdays} कामाचे दिवस नोंदवले आहेत. थकबाकी ₹${tot.calculatedPendingBalance} आहे.`,
    });
  }

  // Check if user asks about earnings / wages / paid / advances
  if (/(earn|earned|salary|wage|income|received\s+so\s+far|paid|advance|ಸಂಪಾದನೆ|ವೇತನ|कमाई|मिला)/i.test(lower)) {
    return localizedReply(language, {
      en: `${workerProfile.name}, your recorded expected wages total ₹${tot.totalExpectedWages}, with ₹${tot.totalPaymentsReceived} received, ₹${tot.totalAdvances} in advances, and ₹${tot.calculatedPendingBalance} as your Calculated Recorded Balance.`,
      kn: `${workerProfile.name} ಅವರೇ, ಒಟ್ಟು ನಿರೀಕ್ಷಿತ ವೇತನ ₹${tot.totalExpectedWages}, ಪಡೆದ ಹಣ ₹${tot.totalPaymentsReceived}, ಮುಂಗಡ ₹${tot.totalAdvances}, ಮತ್ತು ಬಾಕಿ ₹${tot.calculatedPendingBalance} ಆಗಿದೆ.`,
      hi: `${workerProfile.name}, आपकी कुल अपेक्षित मजदूरी ₹${tot.totalExpectedWages} है, ₹${tot.totalPaymentsReceived} प्राप्त हुए, ₹${tot.totalAdvances} एडवांस है, और बकाया ₹${tot.calculatedPendingBalance} है।`,
      ta: `${workerProfile.name}, மொத்த எதிர்பார்க்கப்படும் ஊதியம் ₹${tot.totalExpectedWages}, பெறப்பட்டது ₹${tot.totalPaymentsReceived}, முன்பணம் ₹${tot.totalAdvances}, நிலுவை ₹${tot.calculatedPendingBalance}.`,
      te: `${workerProfile.name}, మొత్తం ఆశించిన వేతనం ₹${tot.totalExpectedWages}, అందుకున్నది ₹${tot.totalPaymentsReceived}, అడ్వాన్స్ ₹${tot.totalAdvances}, బ్యాలెన్స్ ₹${tot.calculatedPendingBalance}.`,
      mr: `${workerProfile.name}, एकूण अपेक्षित मजुरी ₹${tot.totalExpectedWages}, मिळालेले ₹${tot.totalPaymentsReceived}, ॲडव्हान्स ₹${tot.totalAdvances}, आणि थकबाकी ₹${tot.calculatedPendingBalance} आहे.`,
    });
  }

  // Check if user asks about missing links / overdue alerts
  if (/(missing|overdue|alert|warning|problem|issue|ಬಾಕಿ\s*ಎಚ್ಚರಿಕೆ|चेतावनी)/i.test(lower)) {
    const count = missingLinksAndAlerts.length;
    return localizedReply(language, {
      en: count > 0
        ? `You currently have ${count} missing link or overdue alert${count > 1 ? 's' : ''} recorded, and your total Calculated Recorded Balance is ₹${tot.calculatedPendingBalance}. Say "Open missing links" to review them.`
        : `All recorded links are complete with zero missing-link alerts, and your Calculated Recorded Balance is ₹${tot.calculatedPendingBalance}.`,
      kn: count > 0
        ? `ನಿಮ್ಮಲ್ಲಿ ${count} ಮಿಸ್ಸಿಂಗ್ ಲಿಂಕ್ ಎಚ್ಚರಿಕೆಗಳಿವೆ ಮತ್ತು ಒಟ್ಟು ಬಾಕಿ ₹${tot.calculatedPendingBalance} ಇದೆ. ಪರಿಶೀಲಿಸಲು "Open missing links" ಎಂದು ಹೇಳಿ.`
        : `ಯಾವುದೇ ಮಿಸ್ಸಿಂಗ್ ಲಿಂಕ್ ಎಚ್ಚರಿಕೆಗಳಿಲ್ಲ, ನಿಮ್ಮ ಒಟ್ಟು ಬಾಕಿ ₹${tot.calculatedPendingBalance}.`,
      hi: count > 0
        ? `आपके पास ${count} मिसिंग लिंक अलर्ट हैं और कुल बकाया ₹${tot.calculatedPendingBalance} है। इन्हें देखने के लिए "Open missing links" बोलें।`
        : `कोई मिसिंग लिंक अलर्ट नहीं है और आपका कुल बकाया ₹${tot.calculatedPendingBalance} है।`,
      ta: `தற்போது ${count} நிலுவை எச்சரிக்கைகள் உள்ளன. உங்கள் கணக்கிடப்பட்ட நிலுவை ₹${tot.calculatedPendingBalance}.`,
      te: `ప్రస్తుతం ${count} మిస్సింగ్ లింక్ హెచ్చరికలు ఉన్నాయి. మీ మొత్తం బ్యాలెన్స్ ₹${tot.calculatedPendingBalance}.`,
      mr: `सध्या ${count} मिसिंग लिंक सूचना आहेत आणि तुमची एकूण थकबाकी ₹${tot.calculatedPendingBalance} आहे.`,
    });
  }

  // Check if user asks how to use SAKSHI
  if (/(how\s+do\s+i|how\s+to|help|record\s+my\s+daily|ಸಹಾಯ|कैसे\s+रिकॉर्ड)/i.test(lower)) {
    return localizedReply(language, {
      en: `You can speak or type workdays and payments like "Worked 3 days for Ravi" or "Received ₹500 from Ravi", and confirm the draft before saving. Your current Calculated Recorded Balance is ₹${tot.calculatedPendingBalance}.`,
      kn: `"ರವಿ ಅವರ ಬಳಿ 3 ದಿನ ಕೆಲಸ ಮಾಡಿದೆ" ಅಥವಾ "₹500 ಸಿಕ್ಕಿದೆ" ಎಂದು ಹೇಳಿ ದೃಢೀಕರಿಸುವ ಮೂಲಕ ದಾಖಲಿಸಬಹುದು. ನಿಮ್ಮ ಪ್ರಸ್ತುತ ಬಾಕಿ ₹${tot.calculatedPendingBalance}.`,
      hi: `आप "रवि के लिए 3 दिन काम किया" या "₹500 मिले" बोलकर या लिखकर ड्राफ्ट कन्फर्म कर सकते हैं। आपका वर्तमान बकाया ₹${tot.calculatedPendingBalance} है।`,
      ta: `"ரவிக்கு 3 நாள் வேலை செய்தேன்" அல்லது "₹500 கிடைத்தது" எனக் கூறி உறுதிப்படுத்தி பதிவு செய்யலாம். தற்போதைய நிலுவை ₹${tot.calculatedPendingBalance}.`,
      te: `"రవి వద్ద 3 రోజులు పని చేశాను" లేదా "₹500 అందింది" అని చెప్పి నిర్ధారించడం ద్వారా నమోదు చేయవచ్చు. ప్రస్తుత బ్యాలెన్స్ ₹${tot.calculatedPendingBalance}.`,
      mr: `"रवीकडे 3 दिवस काम केले" किंवा "₹500 मिळाले" असे बोलून किंवा टाइप करून तुम्ही नोंदी करू शकता. सध्याची थकबाकी ₹${tot.calculatedPendingBalance} आहे.`,
    });
  }

  // Default pending balance summary (covers "How much money should I receive?", "pending balance", etc.)
  const topPending = employerBreakdown
    .filter((e) => e.pendingBalance > 0)
    .map((e) => `${e.employer}: ₹${e.pendingBalance}`)
    .join(', ');

  return localizedReply(language, {
    en: `${workerProfile.name}, your total Calculated Recorded Balance is ₹${tot.calculatedPendingBalance} across ${tot.totalWorkdays} workdays${topPending ? ` (${topPending})` : ''}.`,
    kn: `${workerProfile.name} ಅವರೇ, ನಿಮ್ಮ ಲೆಕ್ಕದ ಪ್ರಕಾರ ಒಟ್ಟು ₹${tot.calculatedPendingBalance} ಬಾಕಿ ಬರಬೇಕಿದೆ (${tot.totalWorkdays} ಕೆಲಸದ ದಿನಗಳು${topPending ? ` — ${topPending}` : ''}).`,
    hi: `${workerProfile.name}, आपके रिकॉर्ड के अनुसार कुल ₹${tot.calculatedPendingBalance} बकाया मिलना है (${tot.totalWorkdays} कार्यदिवस${topPending ? ` — ${topPending}` : ''})।`,
    ta: `${workerProfile.name}, உங்கள் கணக்கிடப்பட்ட நிலுவை மொத்தம் ₹${tot.calculatedPendingBalance} (${tot.totalWorkdays} வேலை நாட்கள்).`,
    te: `${workerProfile.name}, మీ నమోదైన మొత్తం బ్యాలెన్స్ ₹${tot.calculatedPendingBalance} (${tot.totalWorkdays} పని దినాలు).`,
    mr: `${workerProfile.name}, तुमच्या नोंदीनुसार एकूण थकबाकी ₹${tot.calculatedPendingBalance} आहे (${tot.totalWorkdays} कामाचे दिवस).`,
  });
}

function isLikelyQuestion(text: string): boolean {
  const lower = text.toLowerCase();
  return (
    text.includes('?') ||
    /(how\s+much|how\s+many|what\s+is|who\s+owes|should\s+i\s+receive|pending\s+balance|balance|owe|owed|total\s+earned|earnings|how\s+do\s+i|how\s+to|help|ಎಷ್ಟು|ಯಾವ|ಬಾಕಿ|कितना|कितने|क्या|कैसे|எவ்வளவு|எத்தனை|ఎంత|ఎన్ని|किती)/i.test(
      lower
    )
  );
}

function extractRegexEntry(
  text: string,
  language: LanguageCode,
  existingEmployers: string[],
  referenceDate = '2026-11-28'
): {
  entryType: FlatEntryType;
  employerName: string;
  amount: number;
  durationDays: number;
  ratePerDay: number;
  eventDate: string;
  spokenReply: string;
} {
  const lower = text.toLowerCase();

  let entryType: FlatEntryType = 'work';
  const mentionsWork = /(worked|work\s+\d|\d+\s*(?:days?|day|shifts?|hours?|hrs?)|ಕೆಲಸ|काम)/i.test(lower);
  if (/(advance|loan|ಮುಂಗಡ|अडवांस|पेशगी)/i.test(lower)) {
    entryType = 'advance';
  } else if (/(deduct|deduction|cut|fine|ಕಡಿತ|कटौती)/i.test(lower)) {
    entryType = 'deduction';
  } else if (/(promise|promised|will\s+pay|ಭರವಸೆ|वादा)/i.test(lower)) {
    entryType = 'promise';
  } else if (/(wage\s*rate|agreed\s*rate|rate\s+is|ದರ|रेट)/i.test(lower) || (/per\s*day/i.test(lower) && !mentionsWork)) {
    entryType = 'agreement';
  } else if (/(received|got\s+paid|paid\s+me|payment|upi|gpay|phonepe|cash|ಬಂದಿದೆ|ಪಾವತಿ|मिला|मिले|पेमेंट)/i.test(lower)) {
    entryType = 'payment';
  }

  // Extract INR amount
  let amount = 0;
  const currencyMatch = text.match(/(?:₹|rs\.?|inr|rupees?)\s*([\d,]+(?:\.\d+)?)/i);
  if (currencyMatch) {
    amount = Number(currencyMatch[1].replace(/,/g, '')) || 0;
  } else if (entryType !== 'work') {
    const numMatch = text.match(/\b(\d{2,6}(?:\.\d+)?)\b/);
    if (numMatch) {
      amount = Number(numMatch[1]) || 0;
    }
  } else {
    // Work entry that also mentions a payment or rate
    const paidMatch = text.match(/(?:got|received|paid)\s+(?:₹|rs\.?)?\s*([\d,]+)/i);
    if (paidMatch) amount = Number(paidMatch[1].replace(/,/g, '')) || 0;
  }

  // Extract days worked
  let durationDays = 0;
  const daysMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:days?|day|shifts?|hours?|hrs?|ದಿನ|दिन|நாள்|రోజులు|दिवस)/i);
  if (daysMatch) {
    durationDays = Number(daysMatch[1]) || 0;
  } else {
    for (const [word, val] of Object.entries(SPOKEN_NUMBERS)) {
      if (new RegExp(`\\b${word}\\s+(?:days?|day|shifts?)`, 'i').test(lower)) {
        durationDays = val;
        break;
      }
    }
  }
  if (entryType === 'work' && durationDays === 0 && /(worked|work|ಕೆಲಸ|काम)/i.test(lower)) {
    durationDays = 1;
  }

  // Extract daily rate if agreement or "at 700 per day"
  let ratePerDay = 0;
  const rateMatch = lower.match(/(?:at|rate|@)\s*(?:₹|rs\.?)?\s*([\d,]+)\s*(?:\/\s*day|per\s*day|daily)?/i);
  if (rateMatch && (entryType === 'agreement' || /per\s*day|\/\s*day|daily/i.test(lower))) {
    ratePerDay = Number(rateMatch[1].replace(/,/g, '')) || 0;
    if (entryType === 'agreement' && amount === 0) amount = ratePerDay;
  } else if (entryType === 'agreement' && amount > 0) {
    ratePerDay = amount;
  }

  // Extract employer name from known employers first, else simple preposition heuristic
  let employerName = '';
  for (const existing of existingEmployers) {
    const firstToken = existing.toLowerCase().split(/\s+/)[0];
    if (
      lower.includes(existing.toLowerCase()) ||
      (firstToken.length >= 3 && lower.includes(firstToken))
    ) {
      employerName = existing;
      break;
    }
  }
  if (!employerName) {
    const empMatch = text.match(
      /(?:for|from|to|with)\s+([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)/
    );
    if (empMatch) {
      employerName = empMatch[1].trim();
    }
  }

  // Resolve date
  let eventDate = referenceDate;
  if (/(yesterday|ninne|ನಿನ್ನೆ|कल)/i.test(lower)) {
    const d = new Date(`${referenceDate}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - 1);
    eventDate = d.toISOString().slice(0, 10);
  } else if (/(tomorrow|naale|ನಾಳೆ|udya)/i.test(lower)) {
    const d = new Date(`${referenceDate}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + 1);
    eventDate = d.toISOString().slice(0, 10);
  }

  const summaryBits: string[] = [];
  if (durationDays > 0) summaryBits.push(`${durationDays} day(s)`);
  if (amount > 0) summaryBits.push(`₹${amount}`);
  if (employerName) summaryBits.push(`for ${employerName}`);
  const summaryText = summaryBits.join(' ') || entryType;

  const spokenReply = localizedReply(language, {
    en: `Local demo draft ready for ${summaryText}. Please review and confirm to save.`,
    kn: `${summaryText} ಡ್ರಾಫ್ಟ್ ಸಿದ್ಧವಾಗಿದೆ. ಉಳಿಸಲು ದಯವಿಟ್ಟು ಪರಿಶೀಲಿಸಿ ಮತ್ತು ದೃಢೀಕರಿಸಿ.`,
    hi: `${summaryText} का ड्राफ्ट तैयार है। सेव करने के लिए कृपया जांचें और कन्फर्म करें।`,
    ta: `${summaryText} வரைவு தயார். சேமிக்க சரிபார்த்து உறுதிப்படுத்தவும்.`,
    te: `${summaryText} డ్రాఫ్ట్ సిద్ధమైంది. సేవ్ చేయడానికి దయచేసి నిర్ధారించండి.`,
    mr: `${summaryText} चा मसुदा तयार आहे. जतन करण्यासाठी कृपया तपासा आणि पुष्टी करा.`,
  });

  return {
    entryType,
    employerName,
    amount,
    durationDays,
    ratePerDay,
    eventDate,
    spokenReply,
  };
}

/**
 * Deterministic Local Demo Parser for Live Floating Voice Assistant turns
 * when no Gemini API key is configured.
 */
export function parseLocalDemoLiveTurn(params: {
  transcript?: string;
  language: LanguageCode;
  workerContext: SerializedWorkerVoiceContext;
  existingEmployers: string[];
}): FlatLiveVoiceResponse {
  const clean = (params.transcript || '').trim();

  if (!clean) {
    return {
      intent: 'ANSWER_QUESTION',
      target_route: 'NONE',
      filter_preset: 'NONE',
      highlight_element_id: 'NONE',
      spoken_reply: localizedReply(params.language, {
        en: 'Running in local demo mode without an API key. Please tap the keyboard icon to type a command, or speak in English.',
        kn: 'API ಕೀ ಇಲ್ಲದೆ ಲೋಕಲ್ ಡೆಮೊ ಮೋಡ್‌ನಲ್ಲಿ ನಡೆಯುತ್ತಿದೆ. ದಯವಿಟ್ಟು ಟೈಪ್ ಮಾಡಿ ಅಥವಾ ಸ್ಪಷ್ಟವಾಗಿ ಮಾತನಾಡಿ.',
        hi: 'बिना API कुंजी के लोकल डेमो मोड चल रहा है। कृपया कमांड टाइप करें या स्पष्ट बोलें।',
        ta: 'API விசை இல்லாமல் உள்ளூர் டெமோ பயன்முறையில் இயங்குகிறது. தயவுசெய்து தட்டச்சு செய்யவும்.',
        te: 'API కీ లేకుండా లోకల్ డెమో మోడ్‌లో ఉంది. దయచేసి టైప్ చేయండి.',
        mr: 'API की शिवाय लोकल डेमो मोड सुरू आहे. कृपया कमांड टाइप करा.',
      }),
      transcript: '',
      entry_type: 'NONE',
      employer_name: '',
      amount: 0,
      duration_days: 0,
      rate_per_day: 0,
      event_date: '',
    };
  }

  if (STOP_PATTERN.test(clean)) {
    return {
      intent: 'STOP_SESSION',
      target_route: 'NONE',
      filter_preset: 'NONE',
      highlight_element_id: 'NONE',
      spoken_reply: localizedReply(params.language, {
        en: 'Okay, closing live voice assistant. Tap the mic anytime you need me.',
        kn: 'ಸರಿ, ಧ್ವನಿ ಸಹಾಯಕವನ್ನು ಮುಚ್ಚುತ್ತಿದ್ದೇನೆ. ಬೇಕಾದಾಗ ಮೈಕ್ ಒತ್ತಿ.',
        hi: 'ठीक है, वॉइस असिस्टेंट बंद कर रही हूँ। जरूरत हो तो फिर माइक दबाएं।',
        ta: 'சரி, குரல் உதவியாளரை மூடுகிறேன்.',
        te: 'సరే, వాయిస్ అసిస్టెంట్ మూసివేస్తున్నాను.',
        mr: 'ठीक आहे, व्हॉइस सहाय्यक बंद करत आहे.',
      }),
      transcript: clean,
      entry_type: 'NONE',
      employer_name: '',
      amount: 0,
      duration_days: 0,
      rate_per_day: 0,
      event_date: '',
    };
  }

  const nav = detectNavigationTarget(clean);
  if (nav) {
    return {
      intent: 'NAVIGATE_PAGE',
      target_route: nav.route,
      filter_preset: nav.filterPreset,
      highlight_element_id: nav.highlightId,
      spoken_reply: localizedReply(params.language, {
        en: `Opened ${nav.label} for you.`,
        kn: `${nav.label} ಪುಟವನ್ನು ತೆರೆಯಲಾಗಿದೆ.`,
        hi: `आपके लिए ${nav.label} खोल दिया गया है।`,
        ta: `${nav.label} பக்கம் திறக்கப்பட்டது.`,
        te: `${nav.label} పేజీ తెరవబడింది.`,
        mr: `तुमच्यासाठी ${nav.label} उघडले आहे.`,
      }),
      transcript: clean,
      entry_type: 'NONE',
      employer_name: '',
      amount: 0,
      duration_days: 0,
      rate_per_day: 0,
      event_date: '',
    };
  }

  const looksLikeRecord =
    /(worked|work\s+\d|received|paid|advance|deduct|promise|agreed|rate|₹|rs\.?|days?\s+for|ಕೆಲಸ|ಪಾವತಿ|ಮುಂಗಡ|काम\s+किया|मिला|मिले|एडवांस)/i.test(
      clean
    ) && !isLikelyQuestion(clean);

  if (looksLikeRecord) {
    const parsed = extractRegexEntry(clean, params.language, params.existingEmployers);
    return {
      intent: 'RECORD_ENTRY',
      target_route: 'NONE',
      filter_preset: 'NONE',
      highlight_element_id: 'NONE',
      spoken_reply: parsed.spokenReply,
      transcript: clean,
      entry_type: parsed.entryType,
      employer_name: parsed.employerName,
      amount: parsed.amount,
      duration_days: parsed.durationDays,
      rate_per_day: parsed.ratePerDay,
      event_date: parsed.eventDate,
    };
  }

  const answer = formatQuestionAnswer(clean, params.language, params.workerContext);
  return {
    intent: 'ANSWER_QUESTION',
    target_route: 'NONE',
    filter_preset: 'NONE',
    highlight_element_id: 'NONE',
    spoken_reply: answer,
    transcript: clean,
    entry_type: 'NONE',
    employer_name: '',
    amount: 0,
    duration_days: 0,
    rate_per_day: 0,
    event_date: '',
  };
}

function mapFlatEntry(entryType: FlatEntryType): {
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
 * Deterministic Local Demo Parser for Voice Studio & Offline Sync drafts
 * when no Gemini API key is configured.
 */
export function parseLocalDemoVoiceExtraction(params: {
  transcript?: string;
  language: LanguageCode;
  existingEmployers: string[];
  workerContext?: SerializedWorkerVoiceContext;
  ledgerSummary?: Record<string, unknown>;
}): { raw: VoiceExtractionResponse; draft: ExtractedEventDraft } {
  const clean = (params.transcript || '').trim();
  const fallbackContext: SerializedWorkerVoiceContext = params.workerContext ||
    extractContextFromLedgerSummary(params.ledgerSummary, params.language);

  const flat = parseLocalDemoLiveTurn({
    transcript: clean,
    language: params.language,
    workerContext: fallbackContext,
    existingEmployers: params.existingEmployers,
  });

  const targetRoute: VoiceRoute | null =
    flat.target_route !== 'NONE' ? (flat.target_route as VoiceRoute) : null;
  const filterPreset: VoiceFilterPreset | null =
    flat.filter_preset !== 'NONE' ? (flat.filter_preset as VoiceFilterPreset) : null;
  const highlightId =
    flat.highlight_element_id !== 'NONE' ? flat.highlight_element_id : null;

  let voiceIntent: VoiceIntent = 'query_account';
  let eventType: LedgerEventType = 'work_logged';
  if (flat.intent === 'NAVIGATE_PAGE') {
    voiceIntent = 'navigate_or_filter';
  } else if (flat.intent === 'RECORD_ENTRY') {
    const mapped = mapFlatEntry(flat.entry_type);
    voiceIntent = mapped.voiceIntent;
    eventType = mapped.ledgerType;
  }

  const missingFields: string[] = [];
  if (flat.intent === 'RECORD_ENTRY') {
    if (!flat.employer_name) missingFields.push('employer_name');
    if (!flat.event_date) missingFields.push('event_date');
    if (eventType === 'work_logged' && !flat.duration_days) missingFields.push('duration');
    if (
      (eventType === 'payment_received' ||
        eventType === 'advance_taken' ||
        eventType === 'deduction_logged' ||
        eventType === 'promise_made') &&
      !flat.amount
    ) {
      missingFields.push('amount');
    }
  }

  const raw: VoiceExtractionResponse = {
    transcript: flat.transcript,
    detected_language: params.language,
    intent: voiceIntent,
    confidence: missingFields.length === 0 ? 'high' : 'medium',
    clarification_question: null,
    extracted_event: {
      employer_name: flat.employer_name || null,
      worksite_name: null,
      job_title: null,
      duration: flat.duration_days || null,
      unit: flat.duration_days ? 'days' : null,
      amount: flat.amount || null,
      rate_per_unit: flat.rate_per_day || null,
      currency: 'INR',
      event_date: flat.event_date || null,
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

  const draft: ExtractedEventDraft = {
    event_type: eventType,
    intent: voiceIntent,
    confidence: raw.confidence,
    clarification_question: null,
    detected_language: params.language,
    employer_name: flat.employer_name,
    worksite_name: '',
    job_title: '',
    duration: flat.duration_days || null,
    unit: 'days',
    amount:
      eventType === 'wage_agreement'
        ? flat.rate_per_day || flat.amount || null
        : flat.amount || null,
    rate_per_unit: flat.rate_per_day || null,
    currency: 'INR',
    rate_unit: eventType === 'wage_agreement' || flat.rate_per_day ? 'per_day' : null,
    payment_method: eventType === 'payment_received' ? 'cash' : null,
    event_date: flat.event_date || '2026-11-28',
    due_date: eventType === 'promise_made' ? flat.event_date || null : null,
    deduction_reason: null,
    notes: '',
    confidence_note: '',
    missing_fields: missingFields,
    transcript: flat.transcript,
  };

  return { raw, draft };
}

/**
 * Deterministic Local Q&A response for Memory Assistant (/assistant)
 * when no Gemini API key is configured.
 */
export function answerLocalDemoQuestion(params: {
  question?: string;
  language: LanguageCode;
  ledgerSummary: Record<string, unknown>;
}): { question: string; answer: string } {
  const cleanQ = (params.question || '').trim() || 'What is my pending balance?';
  const ctx = extractContextFromLedgerSummary(params.ledgerSummary, params.language);
  const answer = formatQuestionAnswer(cleanQ, params.language, ctx);
  return {
    question: cleanQ,
    answer,
  };
}

function extractContextFromLedgerSummary(
  ledgerSummary: Record<string, unknown> | undefined,
  language: LanguageCode
): SerializedWorkerVoiceContext {
  const ls = ledgerSummary || {};
  const worker = (ls.worker || ls.profile || {}) as Record<string, string>;
  const dws = (ls.deterministic_wage_summaries || {}) as Record<string, unknown>;
  const globals = (dws.global_totals_inr || {}) as Record<string, number>;
  const byEmployer = Array.isArray(dws.by_employer)
    ? (dws.by_employer as Array<Record<string, unknown>>)
    : [];
  const missingLinks = Array.isArray(ls.missing_links_alerts)
    ? (ls.missing_links_alerts as Array<Record<string, unknown>>)
    : [];

  return {
    referenceDate: '2026-11-28',
    workerProfile: {
      name: worker.display_name || worker.name || 'Worker',
      phone: worker.phone || '',
      emergencyContact: {
        name: worker.emergency_contact_name || '',
        phone: worker.emergency_contact_phone || '',
      },
      trade: worker.primary_trade || worker.trade || '',
      city: worker.home_location || '',
      language,
    },
    deterministicTotals: {
      totalWorkdays: Number(globals.total_confirmed_workdays || 0),
      totalJobs: Array.isArray(ls.jobs) ? ls.jobs.length : 0,
      totalExpectedWages: Number(
        globals.recorded_expected_wages_E_inr ?? globals.total_expected_wages_E ?? 0
      ),
      totalPaymentsReceived: Number(
        globals.recorded_payments_P_inr ?? globals.total_confirmed_payments_P ?? 0
      ),
      totalAdvances: Number(
        globals.recorded_advances_A_inr ?? globals.total_confirmed_advances_A ?? 0
      ),
      totalDeductions: Number(
        globals.recorded_deductions_D_inr ?? globals.total_confirmed_deductions_D ?? 0
      ),
      calculatedPendingBalance: Number(
        globals.calculated_recorded_balance_B_worker_reported_inr ??
          globals.calculated_recorded_balance_B ??
          0
      ),
    },
    employerBreakdown: byEmployer.map((e) => ({
      employer: String(e.employer || 'Employer'),
      daysWorked: Number(e.total_workdays || 0),
      agreedRates: [],
      expectedWages: Number(e.expected_wage_E_inr ?? e.expected_wages_E ?? 0),
      amountPaid: Number(e.payments_P_inr ?? e.payments_P ?? 0),
      advanceTaken: Number(e.advances_A_inr ?? e.advances_A ?? 0),
      deductions: Number(e.deductions_D_inr ?? e.deductions_D ?? 0),
      pendingBalance: Number(
        e.calculated_recorded_balance_B_inr ?? e.calculated_recorded_balance_B ?? 0
      ),
      status: String(e.reconciliation_status ?? e.status ?? ''),
      promises: [],
    })),
    jobBreakdown: [],
    missingLinksAndAlerts: missingLinks.map((m) => ({
      rule: String(m.type || ''),
      severity: String(m.severity || 'medium'),
      employer: String(m.employer_name || ''),
      jobTitle: String(m.job_title || ''),
      amount: typeof m.amount === 'number' ? m.amount : undefined,
      daysOverdue: typeof m.days_overdue === 'number' ? m.days_overdue : undefined,
    })),
    recentActivityRecords: [],
  };
}

export function buildWorkerContextFromDb(
  db: LedgerDatabase,
  rec: GlobalReconciliation,
  language: LanguageCode
): SerializedWorkerVoiceContext {
  const profile = db.profiles[0];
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
    employerBreakdown: rec.employers.map((er) => ({
      employer: er.employer.name,
      daysWorked: er.totalWorkdays,
      agreedRates: [],
      expectedWages: er.totalExpectedWage,
      amountPaid: er.totalPayments,
      advanceTaken: er.totalAdvances,
      deductions: er.totalDeductions,
      pendingBalance: er.calculatedRecordedBalance,
      status: er.statusLabel,
      promises: [],
    })),
    jobBreakdown: [],
    missingLinksAndAlerts: [],
    recentActivityRecords: [],
  };
}
