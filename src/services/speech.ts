import type { LanguageCode } from '../types/ledger';

export const LANG_BCP47: Record<LanguageCode, string> = {
  en: 'en-IN',
  kn: 'kn-IN',
  hi: 'hi-IN',
  ta: 'ta-IN',
  te: 'te-IN',
  mr: 'mr-IN',
};

export function sanitizeTextForSpeech(text: string, language: LanguageCode): string {
  let clean = text
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/[*#_`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (language === 'en') {
    clean = clean.replace(/₹\s?([\d,]+(?:\.\d+)?)/g, 'rupees $1');
  } else if (language === 'hi' || language === 'mr') {
    clean = clean.replace(/₹\s?([\d,]+(?:\.\d+)?)/g, '$1 रुपये');
  } else if (language === 'kn') {
    clean = clean.replace(/₹\s?([\d,]+(?:\.\d+)?)/g, '$1 ರೂಪಾಯಿ');
  } else if (language === 'ta') {
    clean = clean.replace(/₹\s?([\d,]+(?:\.\d+)?)/g, '$1 ரூபாய்');
  } else if (language === 'te') {
    clean = clean.replace(/₹\s?([\d,]+(?:\.\d+)?)/g, '$1 రూపాయలు');
  }
  return clean;
}

export function findVoiceForLanguage(
  voices: SpeechSynthesisVoice[],
  language: LanguageCode
): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const target = LANG_BCP47[language].toLowerCase();
  const prefix = language.toLowerCase();

  return (
    voices.find((v) => v.lang.toLowerCase() === target) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(`${prefix}-`)) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(prefix)) ||
    (language === 'en' ? voices.find((v) => v.lang.toLowerCase().startsWith('en')) : null) ||
    null
  );
}

export function stopBrowserSpeech(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore cancellation failures
    }
  }
}

let cachedVoices: SpeechSynthesisVoice[] = [];

function loadVoicesList(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const list = window.speechSynthesis.getVoices();
  if (list.length > 0) {
    cachedVoices = list;
  }
  return cachedVoices;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  loadVoicesList();
  try {
    window.speechSynthesis.addEventListener?.('voiceschanged', () => {
      loadVoicesList();
    });
  } catch {
    // ignore browsers without addEventListener on speechSynthesis
  }
}

export interface SpeakResult {
  started: boolean;
  hasNativeVoice: boolean;
}

/**
 * Speaks a mother-tongue confirmation reply via browser `window.speechSynthesis`.
 * Uses the matching regional Indian voice when installed; when `skipIfNoNativeVoice` is true
 * and no matching regional voice exists, skips silent/garbled playback immediately so the caller
 * can display the caption and auto-resume continuous listening without stalling.
 */
export function speakMotherTongueReply(
  text: string,
  language: LanguageCode,
  callbacks?: {
    onEnd?: () => void;
    onError?: () => void;
    skipIfNoNativeVoice?: boolean;
  }
): SpeakResult {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) {
    return { started: false, hasNativeVoice: false };
  }

  try {
    const synth = window.speechSynthesis;
    synth.cancel();

    const voices = loadVoicesList();
    const matched = findVoiceForLanguage(voices, language);

    if (callbacks?.skipIfNoNativeVoice && !matched) {
      return { started: false, hasNativeVoice: false };
    }

    const clean = sanitizeTextForSpeech(text, language);
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = LANG_BCP47[language];
    utterance.rate = 1.0;
    utterance.pitch = 1;

    if (matched) {
      utterance.voice = matched;
    }

    utterance.onend = () => callbacks?.onEnd?.();
    utterance.onerror = () => callbacks?.onError?.();

    synth.speak(utterance);
    return { started: true, hasNativeVoice: Boolean(matched) };
  } catch {
    callbacks?.onError?.();
    return { started: false, hasNativeVoice: false };
  }
}
