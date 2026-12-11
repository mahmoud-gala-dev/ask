interface SpeechRecognitionLike extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechResultLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
}

interface SpeechResultLike {
  resultIndex: number;
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
}

type SpeechCtor = new () => SpeechRecognitionLike;

export function speechSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as { SpeechRecognition?: SpeechCtor; webkitSpeechRecognition?: SpeechCtor };
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export interface VoiceHandle {
  stop: () => void;
}

export function startDictation(opts: {
  lang: string;
  onText: (text: string, isFinal: boolean) => void;
  onError?: (message: string) => void;
  onEnd?: () => void;
}): VoiceHandle | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: SpeechCtor; webkitSpeechRecognition?: SpeechCtor };
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) {
    opts.onError?.('المتصفح لا يدعم الإملاء الصوتي. جرّب Chrome.');
    return null;
  }
  const rec = new Ctor();
  rec.lang = opts.lang;
  rec.continuous = true;
  rec.interimResults = true;
  let stopped = false;
  rec.onresult = (event) => {
    let interim = '';
    let final = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      const text = result[0]?.transcript ?? '';
      if (result.isFinal) final += text;
      else interim += text;
    }
    if (final) opts.onText(final, true);
    else if (interim) opts.onText(interim, false);
  };
  rec.onerror = (event) => {
    const code = event?.error ?? 'unknown';
    const map: Record<string, string> = {
      'not-allowed': 'المتصفح منع المايكروفون. اسمح بالوصول من إعدادات الموقع.',
      'no-speech': 'لم أسمع صوتًا، جرّب مرة أخرى.',
      'audio-capture': 'لا يوجد مايكروفون متاح.',
      network: 'الإملاء الصوتي يحتاج اتصالًا بالإنترنت.',
    };
    opts.onError?.(map[code] ?? `تعذر الإملاء (${code}).`);
  };
  rec.onend = () => {
    if (!stopped) opts.onEnd?.();
  };
  try {
    rec.start();
  } catch {
    opts.onError?.('تعذر بدء الإملاء. جرّب مرة أخرى.');
    return null;
  }
  return {
    stop: () => {
      stopped = true;
      try {
        rec.stop();
      } catch {
        /* ignore */
      }
    },
  };
}
