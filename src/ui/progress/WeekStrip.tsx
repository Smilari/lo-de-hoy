import { useState } from 'preact/hooks';
import { addDays, parseLocalDate, type LocalDate } from '../../domain/date';
import { weekOf } from '../../domain/review';
import type { Task } from '../../domain/task';
import type { Translator } from '../../i18n';
import { searchDone, type DoneDay } from '../../state/tasks';
import { pastDayLabel } from '../format';
import { ChevronIcon, CloseIcon, SearchIcon } from '../icons';
import { TaskRow } from '../tasks/TaskRow';

export interface WeekStripProps {
  readonly i18n: Translator;
  readonly today: LocalDate;
  readonly done: ReadonlyMap<LocalDate, readonly Task[]>;
  readonly justCompleted: string | null;
  readonly onToggle: (task: Task) => void;
  readonly onOpen: (task: Task) => void;
}

/** Fuller dots for fuller days, up to three. A glance, not a score. */
const level = (count: number) => Math.min(3, count);

/**
 * What got done, one week at a time: a dot per day that opens that day's tasks, arrows to
 * earlier weeks and a search. It stays the same size however long the history grows.
 */
export function WeekStrip(props: WeekStripProps) {
  const { i18n, today, done } = props;
  const thisWeek = weekOf(today);
  const [back, setBack] = useState(0);
  const [selected, setSelected] = useState<LocalDate | null>(null);
  const [query, setQuery] = useState<string | null>(null);

  const monday = addDays(thisWeek, -7 * back);
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const count = days.reduce((n, day) => n + (done.get(day)?.length ?? 0), 0);
  const hasEarlier = [...done.keys()].some((day) => day < monday);

  const go = (weeks: number) => {
    setBack(weeks);
    setSelected(null);
  };
  const short = (day: LocalDate) =>
    i18n.date(parseLocalDate(day), { day: 'numeric', month: 'short' });
  const range =
    back === 0
      ? i18n.t('tasks.bucket.week')
      : back === 1
        ? i18n.t('done.lastWeek')
        : `${short(monday)} – ${short(addDays(monday, 6))}`;

  const dayTasks = selected ? (done.get(selected) ?? []) : [];
  const results = query === null ? [] : searchDone(done, query);
  const list = (groups: readonly DoneDay[]) =>
    groups.map(({ day, tasks }) => (
      <section key={day} class="done-day" aria-label={pastDayLabel(day, today, i18n)}>
        <h3 class="done-day__heading">{pastDayLabel(day, today, i18n)}</h3>
        <ul class="task-list">
          {tasks.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              today={today}
              i18n={i18n}
              done
              animated={false}
              celebrate={task.id === props.justCompleted}
              onToggle={props.onToggle}
              onOpen={props.onOpen}
            />
          ))}
        </ul>
      </section>
    ));

  return (
    <section class="card week-strip" aria-labelledby="done-title">
      <header class="week-strip__head">
        <h2 id="done-title">{i18n.t('tasks.bucket.done')}</h2>
        <button
          type="button"
          class="icon-button"
          aria-expanded={query !== null}
          aria-label={i18n.t(query === null ? 'done.search' : 'done.closeSearch')}
          onClick={() => {
            setQuery(query === null ? '' : null);
          }}
        >
          {query === null ? <SearchIcon /> : <CloseIcon />}
        </button>
      </header>

      {query !== null ? (
        <div class="week-strip__search">
          <input
            type="search"
            value={query}
            placeholder={i18n.t('done.searchPlaceholder')}
            aria-label={i18n.t('done.search')}
            ref={(el) => {
              if (el && !el.dataset.focused) {
                el.dataset.focused = '';
                el.focus();
              }
            }}
            onInput={(e) => {
              setQuery(e.currentTarget.value);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setQuery(null);
            }}
          />
          {query.trim() && results.length === 0 && (
            <p class="empty empty--small" role="status">
              {i18n.t('done.noResults')}
            </p>
          )}
          {list(results)}
        </div>
      ) : (
        <>
          <div class="week-strip__nav">
            <button
              type="button"
              class="icon-button icon-button--left"
              disabled={!hasEarlier}
              aria-label={i18n.t('done.earlier')}
              onClick={() => {
                go(back + 1);
              }}
            >
              <ChevronIcon />
            </button>
            <p role="status">
              <strong>{range}</strong>{' '}
              <span class="later__count">· {i18n.plural('done.count', count)}</span>
            </p>
            <button
              type="button"
              class="icon-button icon-button--right"
              disabled={back === 0}
              aria-label={i18n.t('done.later')}
              onClick={() => {
                go(back - 1);
              }}
            >
              <ChevronIcon />
            </button>
          </div>
          <div key={monday} class="week-strip__days">
            {days.map((day) => {
              const tasks = done.get(day)?.length ?? 0;
              const date = parseLocalDate(day);
              return (
                <button
                  key={day}
                  type="button"
                  class={`week-day${day === today ? ' is-today' : ''}`}
                  disabled={tasks === 0}
                  aria-expanded={selected === day}
                  aria-label={`${i18n.date(date, { weekday: 'long', day: 'numeric', month: 'long' })}: ${i18n.plural('done.count', tasks)}`}
                  onClick={() => {
                    setSelected(selected === day ? null : day);
                  }}
                >
                  <span class="week-day__name" aria-hidden="true">
                    {i18n.date(date, { weekday: 'narrow' })}
                  </span>
                  {/* The key replays the pop when a task joins the day. */}
                  <span
                    key={tasks}
                    class={`week-day__dot week-day__dot--${String(level(tasks))}`}
                    aria-hidden="true"
                  >
                    {tasks > 0 && tasks}
                  </span>
                </button>
              );
            })}
          </div>
          {selected && dayTasks.length > 0 && list([{ day: selected, tasks: dayTasks }])}
        </>
      )}
    </section>
  );
}
