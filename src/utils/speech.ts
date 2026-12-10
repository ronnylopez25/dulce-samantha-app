// Utilidad de lectura en voz alta con preferencia estricta por locutora femenina en español
import { musicPlayer } from './musicPlayer';

const PRIORITY_FEMALE_VOICES = [
  'microsoft dalia',
  'microsoft sabina',
  'microsoft helena',
  'microsoft laura',
  'microsoft paloma',
  'paulina',
  'monica',
  'mónica',
  'google español',
  'google spanish',
  'sofia',
  'sofía',
  'camila',
  'lucia',
  'lucía',
  'elena',
  'valeria',
  'andrea',
  'carmen',
  'maria',
  'maría',
  'female',
  'woman',
  'mujer',
];

const MALE_VOICE_HINTS = [
  'pablo',
  'raul',
  'raúl',
  'jorge',
  'diego',
  'alvaro',
  'álvaro',
  'carlos',
  'enrique',
  'tomas',
  'tomás',
  'alonso',
  'male',
  'man',
  'hombre',
];

export function selectFemaleSpanishVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const spanishVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('es'));
  if (!spanishVoices.length) return null;

  // Buscar por orden estricto de prioridad (Dalia, Sabina, Helena, Laura, Paulina, Google español...)
  for (const hint of PRIORITY_FEMALE_VOICES) {
    const match = spanishVoices.find((v) => {
      const name = v.name.toLowerCase();
      if (MALE_VOICE_HINTS.some((m) => name.includes(m))) return false;
      return name.includes(hint);
    });
    if (match) return match;
  }

  // Respaldo: cualquier voz en español que no sea masculina
  const nonMale = spanishVoices.find((v) => {
    const name = v.name.toLowerCase();
    return !MALE_VOICE_HINTS.some((m) => name.includes(m));
  });
  return nonMale || spanishVoices[0];
}

export function cleanTextForSpeech(raw: string): string {
  return raw
    .replace(/\*\*/g, '')
    .replace(/\*/g, '')
    .replace(/`/g, '')
    .replace(/#/g, '')
    .replace(/1️⃣/g, 'Paso 1: ')
    .replace(/2️⃣/g, 'Paso 2: ')
    .replace(/3️⃣/g, 'Paso 3: ')
    .replace(/4️⃣/g, 'Paso 4: ')
    .replace(
      /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}\u{200D}]/gu,
      ''
    )
    .replace(/\s+/g, ' ')
    .trim();
}

export function stopSpeech(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  musicPlayer.unduck();
}

export function speakFemaleSpanish(
  rawText: string,
  options?: { onEnd?: () => void; rate?: number; pitch?: number }
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    options?.onEnd?.();
    return;
  }

  const text = cleanTextForSpeech(rawText);
  if (!text) {
    options?.onEnd?.();
    return;
  }

  let finished = false;
  const triggerEnd = () => {
    if (finished) return;
    finished = true;
    musicPlayer.unduck();
    options?.onEnd?.();
  };

  try {
    window.speechSynthesis.cancel();
    musicPlayer.duck();

    const speakNow = () => {
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'es-VE';
      utter.rate = options?.rate ?? 0.95;
      utter.pitch = options?.pitch ?? 1.05;

      const voice = selectFemaleSpanishVoice();
      if (voice) {
        utter.voice = voice;
      }

      utter.onstart = () => musicPlayer.duck();
      utter.onend = triggerEnd;
      utter.onerror = triggerEnd;
      window.speechSynthesis.speak(utter);
    };

    const voices = window.speechSynthesis.getVoices();
    if (voices.length === 0) {
      const handleVoicesChanged = () => {
        window.speechSynthesis.removeEventListener('voiceschanged', handleVoicesChanged);
        speakNow();
      };
      window.speechSynthesis.addEventListener('voiceschanged', handleVoicesChanged, {
        once: true,
      });
      window.setTimeout(() => {
        if (!finished && !window.speechSynthesis.speaking) {
          speakNow();
        }
      }, 280);
    } else {
      speakNow();
    }
  } catch {
    triggerEnd();
  }
}

/**
 * Promesa estrictamente sincronizada con utterance.onend + pausa de asimilación (1s).
 * Incluye respaldo por temporizador si la voz está silenciada o si el navegador no dispara onend.
 */
export function speakFemaleAsync(
  rawText: string,
  options?: {
    muted?: boolean;
    signal?: AbortSignal;
    pauseAfterMs?: number;
    rate?: number;
    pitch?: number;
  }
): Promise<void> {
  const pauseAfter = options?.pauseAfterMs ?? 1000;
  const text = cleanTextForSpeech(rawText);

  return new Promise((resolve) => {
    if (options?.signal?.aborted) {
      resolve();
      return;
    }

    let settled = false;
    let fallbackTimer: number | null = null;
    let pauseTimer: number | null = null;

    const cleanup = () => {
      if (fallbackTimer) window.clearTimeout(fallbackTimer);
      if (pauseTimer) window.clearTimeout(pauseTimer);
      options?.signal?.removeEventListener('abort', onAbort);
    };

    const finishImmediately = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve();
    };

    const finishWithPause = () => {
      if (settled) return;
      if (options?.signal?.aborted) {
        finishImmediately();
        return;
      }
      pauseTimer = window.setTimeout(() => {
        finishImmediately();
      }, pauseAfter);
    };

    const onAbort = () => {
      stopSpeech();
      finishImmediately();
    };

    options?.signal?.addEventListener('abort', onAbort, { once: true });

    const estimatedMs = Math.max(2600, Math.min(18000, text.length * 62));

    if (
      options?.muted ||
      !text ||
      typeof window === 'undefined' ||
      !('speechSynthesis' in window)
    ) {
      fallbackTimer = window.setTimeout(() => {
        finishWithPause();
      }, Math.min(estimatedMs, 6500));
      return;
    }

    // Respaldo de seguridad por si el navegador silencia o falla el evento onend
    fallbackTimer = window.setTimeout(() => {
      finishWithPause();
    }, estimatedMs + 6000);

    speakFemaleSpanish(text, {
      rate: options?.rate ?? 0.95,
      pitch: options?.pitch ?? 1.05,
      onEnd: () => {
        if (fallbackTimer) window.clearTimeout(fallbackTimer);
        finishWithPause();
      },
    });
  });
}
