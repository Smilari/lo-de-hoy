import { useEffect, useRef, useState } from 'preact/hooks';
import { hintKind } from '../../domain/first-steps';
import type { Translator } from '../../i18n';
import type { FirstStepProvider } from '../../platform/ports';

export interface FirstStepIdeasProps {
  readonly i18n: Translator;
  readonly title: string;
  readonly note: string;
  /** Claude when available; null uses the built-in hints. */
  readonly provider: FirstStepProvider | null;
  readonly onPick: (step: string) => void;
}

type Ideas =
  | { readonly kind: 'idle' }
  | { readonly kind: 'loading' }
  | { readonly kind: 'ready'; readonly steps: readonly string[]; readonly note?: string };

/** "Suggest" next to the first-step field: three tiny ways in, one tap to use. */
export function FirstStepIdeas({ i18n, title, note, provider, onPick }: FirstStepIdeasProps) {
  const [ideas, setIdeas] = useState<Ideas>({ kind: 'idle' });
  const [refused, setRefused] = useState(false);
  const requestRef = useRef<AbortController | null>(null);
  useEffect(() => () => requestRef.current?.abort(), []);

  const hints = (): string[] => {
    const kind = hintKind(title, i18n.locale);
    return (['a', 'b', 'c'] as const).map((key) => i18n.t(`firstStep.hint.${kind}.${key}`));
  };

  const suggest = async () => {
    if (!provider || refused) {
      setIdeas({ kind: 'ready', steps: hints() });
      return;
    }
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setIdeas({ kind: 'loading' });
    try {
      const steps = await provider.suggest(
        { title, note, language: i18n.locale },
        controller.signal,
      );
      if (!controller.signal.aborted) setIdeas({ kind: 'ready', steps });
    } catch (e) {
      if (controller.signal.aborted) return;
      if ((e as { code?: unknown } | null)?.code === 'not_granted') setRefused(true);
      setIdeas({ kind: 'ready', steps: hints(), note: i18n.t('firstStep.failed') });
    }
  };

  return (
    <div class="ideas">
      <button
        type="button"
        class="button button--ghost button--small ideas__ask"
        disabled={!title.trim() || ideas.kind === 'loading'}
        onClick={() => void suggest()}
      >
        {i18n.t('firstStep.suggest')}
      </button>
      {ideas.kind === 'loading' && (
        <p class="ideas__note" role="status">
          {i18n.t('firstStep.thinking')}
        </p>
      )}
      {ideas.kind === 'ready' && (
        <>
          {ideas.note && <p class="ideas__note">{ideas.note}</p>}
          <div class="ideas__chips">
            {ideas.steps.map((step) => (
              <button
                key={step}
                type="button"
                class="chip"
                onClick={() => {
                  onPick(step);
                  setIdeas({ kind: 'idle' });
                }}
              >
                {step}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
