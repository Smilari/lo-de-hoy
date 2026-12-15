import { useEffect, useRef, useState } from 'preact/hooks';
import { hintKind } from '../../domain/first-steps';
import type { Translator } from '../../i18n';
import type { FirstStepProvider, MilestoneProvider, MilestoneRequest } from '../../platform/ports';

interface IdeasProps {
  readonly label: string;
  readonly thinking: string;
  /** Shown above the fallback when the request fails. */
  readonly failed: string;
  readonly disabled: boolean;
  /** Null when there is nobody to ask; then only the fallback is shown. */
  readonly load: ((signal: AbortSignal) => Promise<string[]>) | null;
  /** Ideas to offer without asking, or when asking fails. */
  readonly fallback: () => string[];
  readonly onPick: (idea: string) => void;
}

type State =
  | { readonly kind: 'idle' }
  | { readonly kind: 'loading' }
  | { readonly kind: 'ready'; readonly ideas: readonly string[]; readonly note?: string };

/** A "suggest" button that offers a few ideas as chips; one tap uses one. */
function Ideas({ label, thinking, failed, disabled, load, fallback, onPick }: IdeasProps) {
  const [state, setState] = useState<State>({ kind: 'idle' });
  const [refused, setRefused] = useState(false);
  const requestRef = useRef<AbortController | null>(null);
  useEffect(() => () => requestRef.current?.abort(), []);

  const suggest = async () => {
    if (!load || refused) {
      setState({ kind: 'ready', ideas: fallback() });
      return;
    }
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setState({ kind: 'loading' });
    try {
      const ideas = await load(controller.signal);
      if (!controller.signal.aborted) setState({ kind: 'ready', ideas });
    } catch (e) {
      if (controller.signal.aborted) return;
      if ((e as { code?: unknown } | null)?.code === 'not_granted') setRefused(true);
      setState({ kind: 'ready', ideas: fallback(), note: failed });
    }
  };

  return (
    <div class="ideas">
      <button
        type="button"
        class="button button--ghost button--small ideas__ask"
        disabled={disabled || state.kind === 'loading'}
        onClick={() => void suggest()}
      >
        {label}
      </button>
      {state.kind === 'loading' && (
        <p class="ideas__note" role="status">
          {thinking}
        </p>
      )}
      {state.kind === 'ready' && (
        <>
          {state.note && <p class="ideas__note">{state.note}</p>}
          <div class="ideas__chips">
            {state.ideas.map((idea) => (
              <button
                key={idea}
                type="button"
                class="chip"
                onClick={() => {
                  onPick(idea);
                  setState({ kind: 'idle' });
                }}
              >
                {idea}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export interface FirstStepIdeasProps {
  readonly i18n: Translator;
  readonly title: string;
  readonly note: string;
  /** Claude when available; null uses the built-in hints. */
  readonly provider: FirstStepProvider | null;
  readonly onPick: (step: string) => void;
}

/** Three tiny ways into a task, from Claude or the built-in hints. */
export function FirstStepIdeas({ i18n, title, note, provider, onPick }: FirstStepIdeasProps) {
  return (
    <Ideas
      label={i18n.t('firstStep.suggest')}
      thinking={i18n.t('firstStep.thinking')}
      failed={i18n.t('firstStep.failed')}
      disabled={!title.trim()}
      load={
        provider
          ? (signal) => provider.suggest({ title, note, language: i18n.locale }, signal)
          : null
      }
      fallback={() => {
        const kind = hintKind(title, i18n.locale);
        return (['a', 'b', 'c'] as const).map((key) => i18n.t(`firstStep.hint.${kind}.${key}`));
      }}
      onPick={onPick}
    />
  );
}

export interface MilestoneIdeasProps {
  readonly i18n: Translator;
  readonly request: Omit<MilestoneRequest, 'language'>;
  readonly provider: MilestoneProvider;
  readonly onPick: (milestone: string) => void;
}

/** Three possible next milestones from Claude. There are no built-in ones to fall back on. */
export function MilestoneIdeas({ i18n, request, provider, onPick }: MilestoneIdeasProps) {
  return (
    <Ideas
      label={i18n.t('goals.editor.suggestMilestones')}
      thinking={i18n.t('goals.editor.thinkingMilestones')}
      failed={i18n.t('goals.editor.milestonesFailed')}
      disabled={!request.title.trim()}
      load={(signal) => provider.suggest({ ...request, language: i18n.locale }, signal)}
      fallback={() => []}
      onPick={onPick}
    />
  );
}
