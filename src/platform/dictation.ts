import type { Dictation, DictationEvents, DictationProblem } from './ports';

/** The part of the Claude artifact `dictation` capability the app uses. */
export interface ArtifactDictation {
  start(options?: { language?: string }): Promise<void>;
  stop(): Promise<void>;
  onPartial(handler: (e: { text: string }) => void): () => void;
  onFinal(handler: (e: { text: string }) => void): () => void;
  onState(handler: (e: { state: string; reason?: string }) => void): () => void;
}

function problemFrom(code: string | undefined): DictationProblem | undefined {
  if (code === undefined || code === 'stopped' || code === 'viewer_stopped' || code === 'hidden')
    return undefined;
  if (code === 'not_granted') return 'denied';
  if (code === 'unavailable') return 'unavailable';
  return code === 'dismissed' || code === 'time_limit' ? undefined : 'failed';
}

export function createArtifactDictation(d: ArtifactDictation): Dictation {
  return {
    start: (language) => d.start({ language }),
    stop: () => d.stop(),
    subscribe(events: DictationEvents) {
      const offs = [
        d.onPartial(({ text }) => {
          events.partial(text);
        }),
        d.onFinal(({ text }) => {
          events.final(text);
        }),
        d.onState(({ state, reason }) => {
          events.state(state === 'listening' || state === 'starting', problemFrom(reason));
        }),
      ];
      return () => {
        for (const off of offs) off();
      };
    },
  };
}

/** Minimal typing of the Web Speech API, which TypeScript's DOM library omits. */
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<SpeechResultLike> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
}
interface SpeechResultLike {
  readonly isFinal: boolean;
  readonly 0: { readonly transcript: string };
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export function webSpeechConstructor(scope: object): SpeechRecognitionCtor | null {
  const w = scope as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** The browser's own speech recognition (Chrome, Edge, Safari) for the website build. */
export function createWebSpeechDictation(Recognition: SpeechRecognitionCtor): Dictation {
  const listeners = new Set<DictationEvents>();
  let recognition: SpeechRecognitionLike | null = null;
  let problem: DictationProblem | undefined;
  const emit = (fn: (e: DictationEvents) => void) => {
    for (const l of listeners) fn(l);
  };

  return {
    start(language) {
      if (recognition) return Promise.resolve();
      const r = new Recognition();
      recognition = r;
      problem = undefined;
      r.lang = language;
      r.continuous = true;
      r.interimResults = true;
      r.onresult = (e) => {
        let partial = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const result = e.results[i];
          if (!result) continue;
          if (result.isFinal)
            emit((l) => {
              l.final(` ${result[0].transcript.trim()}`);
            });
          else partial += result[0].transcript;
        }
        emit((l) => {
          l.partial(partial);
        });
      };
      r.onerror = (e) => {
        problem =
          e.error === 'not-allowed' || e.error === 'service-not-allowed'
            ? 'denied'
            : e.error === 'aborted' || e.error === 'no-speech'
              ? undefined
              : 'failed';
      };
      r.onend = () => {
        recognition = null;
        emit((l) => {
          l.partial('');
          l.state(false, problem);
        });
      };
      try {
        r.start();
      } catch {
        recognition = null;
        return Promise.reject(new Error('dictation could not start'));
      }
      emit((l) => {
        l.state(true);
      });
      return Promise.resolve();
    },
    stop() {
      recognition?.stop();
      return Promise.resolve();
    },
    subscribe(events) {
      listeners.add(events);
      return () => {
        listeners.delete(events);
      };
    },
  };
}
