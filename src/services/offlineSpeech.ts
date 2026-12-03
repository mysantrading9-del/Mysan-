import { getLanguageByCode } from '../languages';

export interface OfflineSpeakResult {
  started: boolean;
  reason?: string;
}

export function cleanTextForSpeech(rawText: string): string {
  return rawText
    .replace(/```[\s\S]*?```/g, ' Bloc de code. ')
    .replace(/\$\$?([^$]+)\$\$?/g, ' $1 ')
    .replace(/[#*_`>|]/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 2500);
}

/**
 * Offline degraded TTS fallback using device SpeechSynthesis.
 * Strictly refuses to fake Wolof using a French voice!
 */
export function speakOfflineIfSupported(
  text: string,
  langCode: string,
  rate: number,
  onEnd: () => void,
  onError: (msg: string) => void
): OfflineSpeakResult {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return {
      started: false,
      reason: 'Synthèse vocale locale indisponible hors ligne sur cet appareil.',
    };
  }

  const effectiveLang = (langCode || 'fr').toLowerCase();
  // Never impersonate Wolof with a French/English system voice
  if (effectiveLang === 'wo' || effectiveLang.startsWith('wo')) {
    return {
      started: false,
      reason:
        'Hors ligne : aucune voix Wolof locale n’est installée sur cet appareil (MYSAN IA ne remplace jamais le Wolof par une voix française). Reconnectez Internet pour la voix Wolof adaptative.',
    };
  }

  const synth = window.speechSynthesis;
  const voices = synth.getVoices();
  const targetPrefix = getLanguageByCode(effectiveLang).bcp47.split('-')[0].toLowerCase();
  const matchingVoice = voices.find((v) => v.lang.toLowerCase().startsWith(targetPrefix));

  if (voices.length > 0 && !matchingVoice && effectiveLang !== 'auto') {
    return {
      started: false,
      reason: `Hors ligne : aucune voix locale (${targetPrefix.toUpperCase()}) installée sur cet appareil.`,
    };
  }

  try {
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(cleanTextForSpeech(text));
    utterance.lang = matchingVoice?.lang || getLanguageByCode(effectiveLang).bcp47 || 'fr-FR';
    if (matchingVoice) utterance.voice = matchingVoice;
    utterance.rate = Math.max(0.6, Math.min(1.8, rate || 1.0));
    utterance.onend = onEnd;
    utterance.onerror = () => onError('Lecture vocale hors ligne interrompue.');
    synth.speak(utterance);
    return { started: true };
  } catch {
    return {
      started: false,
      reason: 'Impossible de démarrer la lecture vocale hors ligne.',
    };
  }
}

export function stopOfflineSpeech(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export interface BrowserSpeechRecHandle {
  stop: () => void;
}

export function startOfflineSpeechRecognition(
  langCode: string,
  onTranscript: (text: string) => void,
  onError: (msg: string) => void,
  onEnd: () => void
): BrowserSpeechRecHandle | null {
  const win = window as unknown as {
    SpeechRecognition?: new () => {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: (ev: { error: string }) => void;
      onend: () => void;
      start: () => void;
      stop: () => void;
    };
    webkitSpeechRecognition?: new () => {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: (ev: { error: string }) => void;
      onend: () => void;
      start: () => void;
      stop: () => void;
    };
  };

  const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
  if (!Rec) return null;

  try {
    const rec = new Rec();
    const bcp47 = langCode === 'auto' || langCode === 'wo' ? 'fr-SN' : getLanguageByCode(langCode).bcp47;
    rec.lang = bcp47;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (ev) => {
      const text = ev.results?.[0]?.[0]?.transcript || '';
      if (text.trim()) onTranscript(text.trim());
    };
    rec.onerror = (ev) => {
      onError(
        ev.error === 'not-allowed'
          ? 'Autorisation microphone refusée par le navigateur.'
          : 'Reconnaissance vocale hors ligne indisponible sans connexion.'
      );
    };
    rec.onend = onEnd;
    rec.start();
    return { stop: () => rec.stop() };
  } catch {
    return null;
  }
}
