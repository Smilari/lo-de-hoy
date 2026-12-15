import { useEffect, useRef } from 'preact/hooks';
import {
  FOCUS_MINUTES,
  isFinished,
  isFresh,
  isRunning,
  minutes,
  pause,
  play,
  remaining,
  withDuration,
  type FocusSession,
} from '../../domain/focus';
import type { Task } from '../../domain/task';
import type { Translator } from '../../i18n';
import { clockLabel } from '../format';

export interface FocusSheetProps {
  readonly task: Task;
  readonly session: FocusSession;
  readonly i18n: Translator;
  /** Current time in epoch ms (ticks while the dialog is open). */
  readonly time: number;
  readonly onChange: (session: FocusSession) => void;
  readonly onDone: () => void;
  readonly onClose: () => void;
}

const RING = 2 * Math.PI * 54;

/** One task and a visible timer. Leaving keeps a running session going. */
export function FocusSheet({
  task,
  session,
  i18n,
  time,
  onChange,
  onDone,
  onClose,
}: FocusSheetProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const playButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
    playButton.current?.focus();
  }, []);

  const left = remaining(session, time);
  const finished = isFinished(session, time);
  const running = isRunning(session) && !finished;
  const progress = 1 - left / session.durationMs;
  const state = finished
    ? i18n.t('focus.finished')
    : running
      ? i18n.t('focus.running')
      : isFresh(session)
        ? i18n.t('focus.idle')
        : i18n.t('focus.paused');
  const playLabel = running
    ? i18n.t('focus.pause')
    : finished
      ? i18n.t('focus.again')
      : isFresh(session)
        ? i18n.t('focus.start')
        : i18n.t('focus.resume');

  return (
    <dialog ref={dialog} class="sheet focus" aria-labelledby="focus-title" onClose={onClose}>
      <div class="sheet__body focus__body">
        <h2 id="focus-title" class="focus__title">
          {task.title}
        </h2>
        {task.firstStep && (
          <p class="focus__step">{i18n.t('focus.firstStep', { step: task.firstStep })}</p>
        )}

        <div
          class={`focus__clock focus__clock--${
            finished ? 'done' : running ? 'running' : isFresh(session) ? 'fresh' : 'paused'
          }`}
        >
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <defs>
              <linearGradient id="focus-gradient" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" class="focus__stop-a" />
                <stop offset="100%" class="focus__stop-b" />
              </linearGradient>
            </defs>
            <circle class="focus__track" cx="60" cy="60" r="54" />
            <circle
              class="focus__ring"
              cx="60"
              cy="60"
              r="54"
              stroke-dasharray={RING}
              stroke-dashoffset={RING * (1 - progress)}
            />
            {progress > 0 && !finished && (
              <circle
                class="focus__head"
                cx={60 + 54 * Math.cos(progress * 2 * Math.PI)}
                cy={60 + 54 * Math.sin(progress * 2 * Math.PI)}
                r="7"
              />
            )}
          </svg>
          <div class="focus__time">
            <span class="focus__digits" role="timer" aria-live="off">
              {finished ? '0:00' : clockLabel(left)}
            </span>
            <span class="focus__state" aria-live="polite">
              {state}
            </span>
          </div>
        </div>

        {isFresh(session) && (
          <fieldset class="choice choice--center">
            <legend class="visually-hidden">{i18n.t('focus.length')}</legend>
            {FOCUS_MINUTES.map((m) => (
              <label key={m} class="choice__option">
                <input
                  type="radio"
                  name="focus-length"
                  checked={session.durationMs === minutes(m)}
                  onChange={() => {
                    onChange(withDuration(session, minutes(m)));
                  }}
                />
                <span>{i18n.t('focus.minutes', { count: m })}</span>
              </label>
            ))}
          </fieldset>
        )}

        <div class="focus__actions">
          <button
            ref={playButton}
            type="button"
            class="button button--primary focus__play"
            onClick={() => {
              onChange(running ? pause(session, time) : play(session, time));
            }}
          >
            {playLabel}
          </button>
          <div class="focus__secondary">
            <button type="button" class="button button--secondary" onClick={onDone}>
              {i18n.t('focus.done')}
            </button>
            <button
              type="button"
              class="button button--ghost"
              onClick={() => dialog.current?.close()}
            >
              {i18n.t('focus.leave')}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
