import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { addDays, isLocalDate, parseLocalDate, type LocalDate } from '../../domain/date';
import type { Goal } from '../../domain/goal';
import { weekOf } from '../../domain/review';
import { bucketOf, isOpen, moveTo, type Task } from '../../domain/task';
import type { Translator } from '../../i18n';

export interface TaskMenuProps {
  readonly i18n: Translator;
  readonly today: LocalDate;
  readonly task: Task;
  /** Where the pointer was, in the viewport. */
  readonly x: number;
  readonly y: number;
  readonly canPlanToday: boolean;
  readonly goals: readonly Goal[];
  readonly onToggle: () => void;
  readonly onToggleToday: () => void;
  readonly onToggleLater: () => void;
  /** Null takes the date away. */
  readonly onDate: (due: LocalDate | null) => void;
  readonly onGoal: (goal: Goal | null) => void;
  readonly onFocus: () => void;
  readonly onDelete: () => void;
  /** `refocus` when the keyboard should go back to the row, not to what was clicked. */
  readonly onClose: (refocus: boolean) => void;
}

const MARGIN = 8;
const ITEMS = 'button:not(:disabled), input';

/** Quick actions on a task, next to the pointer. Arrows move, Enter picks, Escape closes. */
export function TaskMenu(props: TaskMenuProps) {
  const { i18n, today, task, goals, x, y, onClose } = props;
  const menu = useRef<HTMLDivElement>(null);
  const [picking, setPicking] = useState(false);

  // Kept inside the window, whatever the size of the menu.
  useLayoutEffect(() => {
    const el = menu.current;
    if (!el) return;
    // Not getBoundingClientRect: the opening animation shrinks what it reports.
    const { offsetWidth: width, offsetHeight: height } = el;
    const within = (at: number, size: number, room: number) =>
      `${String(Math.max(MARGIN, Math.min(at, room - size - MARGIN)))}px`;
    el.style.setProperty('left', within(x, width, innerWidth));
    el.style.setProperty('top', within(y, height, innerHeight));
  }, [x, y, picking]);

  useEffect(() => {
    menu.current?.querySelector<HTMLElement>(ITEMS)?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const dismiss = () => {
      onClose(false);
    };
    const outside = (event: Event) => {
      if (!menu.current?.contains(event.target as Node)) dismiss();
    };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('scroll', outside, true);
    window.addEventListener('resize', dismiss);
    window.addEventListener('blur', dismiss);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('scroll', outside, true);
      window.removeEventListener('resize', dismiss);
      window.removeEventListener('blur', dismiss);
    };
  }, [onClose]);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' || event.key === 'Tab') {
      event.preventDefault();
      onClose(true);
      return;
    }
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (!step || (event.target as Element).matches('input')) return;
    event.preventDefault();
    const items = [...(menu.current?.querySelectorAll<HTMLElement>(ITEMS) ?? [])];
    const at = items.indexOf(document.activeElement as HTMLElement);
    items[(at + step + items.length) % items.length]?.focus();
  };

  const run = (action: () => void) => () => {
    action();
    // After it, so the focus lands on the row in its new place.
    onClose(true);
  };
  const item = (label: string, action: () => void, disabled = false) => (
    <button
      type="button"
      role="menuitem"
      class="menu__item"
      disabled={disabled}
      onClick={run(action)}
    >
      {label}
    </button>
  );
  const chip = (label: string, action: () => void) => (
    <button type="button" role="menuitem" class="menu__chip" onClick={action}>
      {label}
    </button>
  );

  const open = isOpen(task);
  const bucket = bucketOf(task, today);
  const tomorrow = addDays(today, 1);
  const monday = addDays(weekOf(today), 7);

  return (
    <div
      ref={menu}
      class="menu"
      role="menu"
      aria-label={i18n.t('menu.label', { title: task.title })}
      onKeyDown={onKeyDown}
      onContextMenu={(e) => {
        e.preventDefault();
      }}
    >
      {open ? (
        <>
          {bucket === 'today'
            ? item(i18n.t('menu.leaveToday'), props.onToggleToday)
            : item(
                i18n.t(props.canPlanToday ? 'tasks.doToday' : 'menu.todayFull'),
                props.onToggleToday,
                !props.canPlanToday,
              )}
          {bucket === 'later' &&
            task.due === null &&
            item(i18n.t('menu.toWeek'), props.onToggleLater)}
          {bucket !== 'later' &&
            moveTo(task, 'later', today) !== null &&
            item(i18n.t('menu.toLater'), props.onToggleLater)}
          {item(i18n.t('menu.focus'), props.onFocus)}

          {/* A repeating task lives by its own dates; those are changed in the editor. */}
          {!task.repeat && (
            <div class="menu__group" role="group" aria-label={i18n.t('menu.date')}>
              <span class="menu__label">{i18n.t('menu.date')}</span>
              {picking ? (
                <form
                  class="menu__date"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const value = new FormData(e.currentTarget).get('due');
                    if (typeof value === 'string' && isLocalDate(value))
                      run(() => {
                        props.onDate(value);
                      })();
                  }}
                >
                  <input
                    type="date"
                    name="due"
                    required
                    min={today}
                    defaultValue={task.due ?? tomorrow}
                    aria-label={i18n.t('menu.date')}
                    ref={(el) => {
                      if (el && !el.dataset.focused) {
                        el.dataset.focused = '';
                        el.focus();
                      }
                    }}
                  />
                  <button type="submit" class="menu__chip">
                    {i18n.t('menu.setDate')}
                  </button>
                </form>
              ) : (
                <div class="menu__chips">
                  {chip(
                    i18n.t('dates.tomorrow'),
                    run(() => {
                      props.onDate(tomorrow);
                    }),
                  )}
                  {monday !== tomorrow &&
                    chip(
                      i18n.date(parseLocalDate(monday), { weekday: 'long' }),
                      run(() => {
                        props.onDate(monday);
                      }),
                    )}
                  {chip(i18n.t('menu.pickDate'), () => {
                    setPicking(true);
                  })}
                  {task.due !== null &&
                    chip(
                      i18n.t('menu.noDate'),
                      run(() => {
                        props.onDate(null);
                      }),
                    )}
                </div>
              )}
            </div>
          )}

          {goals.length > 0 && (
            <div class="menu__group" role="group" aria-label={i18n.t('menu.goal')}>
              <span class="menu__label">{i18n.t('menu.goal')}</span>
              {goals.map((goal) => {
                const linked = task.goalId === goal.id;
                return (
                  <button
                    key={goal.id}
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={linked}
                    class="menu__item menu__item--goal"
                    style={{ '--goal': `var(--goal-${String(goal.color)})` }}
                    onClick={run(() => {
                      props.onGoal(linked ? null : goal);
                    })}
                  >
                    <span class="goal-dot" aria-hidden="true" />
                    <span class="menu__goal-title">{goal.title}</span>
                    {linked && <span aria-hidden="true">✓</span>}
                  </button>
                );
              })}
            </div>
          )}
        </>
      ) : (
        item(i18n.t('menu.reopen'), props.onToggle)
      )}
      <div class="menu__group">
        <button
          type="button"
          role="menuitem"
          class="menu__item menu__item--danger"
          onClick={run(props.onDelete)}
        >
          {i18n.t('menu.delete')}
        </button>
      </div>
    </div>
  );
}
