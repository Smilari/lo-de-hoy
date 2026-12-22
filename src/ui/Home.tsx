import { useEffect, useRef, useState } from 'preact/hooks';
import type { ParsedCapture } from '../domain/capture/parse';
import type { LocalDate } from '../domain/date';
import { TODAY_LIMIT, type Task, type TaskId } from '../domain/task';
import type { Translator } from '../i18n';
import type { DoneDay, Lists } from '../state/tasks';
import { pastDayLabel } from './format';
import { ChevronIcon, FlagIcon, SettingsIcon } from './icons';
import { CaptureBar } from './tasks/CaptureBar';
import { SuggestionCard } from './tasks/SuggestionCard';
import type { Suggestion } from '../state/suggest';
import type { Dictation } from '../platform/ports';
import { DayRing } from './progress/DayRing';
import { TaskRow } from './tasks/TaskRow';
import type { Goal } from '../domain/goal';
import { GoalsSummary } from './goals/GoalsSummary';
import { useDragBoard, type DragBoardHandlers } from './hooks/useDragBoard';
import type { SwipeAction } from './hooks/swipeMath';
import { useSwipeRows } from './hooks/useSwipeRows';

export interface HomeProps {
  readonly i18n: Translator;
  readonly today: LocalDate;
  readonly lists: Lists;
  /** A short celebration on the sky, e.g. after the whole weekly review. */
  readonly celebrating: boolean;
  /** The task completed a moment ago, which celebrates once. */
  readonly justCompleted: string | null;
  /** Recently completed tasks by day, for the Done list at the end. */
  readonly done: readonly DoneDay[];
  readonly canPlanToday: boolean;
  readonly notice: string | null;
  readonly captureRef: { current: HTMLInputElement | null };
  readonly onAdd: (parsed: ParsedCapture) => void;
  readonly onToggle: (task: Task) => void;
  readonly onOpen: (task: Task) => void;
  readonly onPlan: (task: Task) => void;
  readonly onDrop: DragBoardHandlers['onDrop'];
  readonly canDrop: DragBoardHandlers['canDrop'];
  readonly onFocus: (task: Task) => void;
  /** A row swiped past its trigger: right completes, left deletes. */
  readonly onSwipe: (id: string, action: SwipeAction) => void;
  readonly dictation: Dictation | null;
  readonly onDictationMissing?: (() => void) | undefined;
  /** Shown under Today while it has room. */
  readonly suggestion: Suggestion | null;
  readonly onSkipSuggestion: (task: Task) => void;
  /** The task with a running focus timer and its remaining time. */
  readonly focus: { readonly taskId: TaskId; readonly label: string } | null;
  readonly onSettings: () => void;
  readonly onGoals: () => void;
  /** This week's review while it is due: whether it has started and how much is left. */
  readonly review: { readonly started: boolean; readonly stepsLeft: number } | null;
  readonly onStartReview: () => void;
  /** Shown under the lists when the review card is not: how this week's review stands. */
  readonly reviewHint: string;
  readonly onDismissReview: () => void;
  /** CSS custom properties for the Today panel's sky at this time of day. */
  readonly sky: Record<string, string>;
  /** Active goals and their open steps, for the summary under Today. */
  readonly goals: readonly Goal[];
  readonly goalSteps: ReadonlyMap<string, number>;
  /** Colour of each active goal, to mark its tasks. */
  readonly goalColors: ReadonlyMap<string, number>;
}

const PHONE_QUERY = '(max-width: 599px)';

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(
    () => typeof matchMedia === 'function' && matchMedia(query).matches,
  );
  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const list = matchMedia(query);
    const update = () => {
      setMatches(list.matches);
    };
    list.addEventListener('change', update);
    return () => {
      list.removeEventListener('change', update);
    };
  }, [query]);
  return matches;
}

export function Home(props: HomeProps) {
  const { i18n, today, lists } = props;
  const board = useRef<HTMLDivElement>(null);
  useDragBoard(board, { onDrop: props.onDrop, canDrop: props.canDrop });
  useSwipeRows(board, props.onSwipe);
  const phone = useMediaQuery(PHONE_QUERY);
  const dateText = i18n.date(new Date(`${today}T12:00:00`), {
    weekday: 'long',
    month: phone ? 'short' : 'long',
    day: 'numeric',
  });
  const done = lists.doneToday.length;
  // Overdue tasks sit in the Today panel too, so the count and the ring include them.
  const total = done + lists.today.length + lists.overdue.length;
  const allDone = total > 0 && done === total;
  const rowProps = { today, i18n, onToggle: props.onToggle, onOpen: props.onOpen };
  const celebrate = (task: Task) => task.id === props.justCompleted;
  const colorOf = (task: Task) =>
    task.goalId ? (props.goalColors.get(task.goalId) ?? null) : null;
  const focusProps = (task: Task) => ({
    onFocus: props.onFocus,
    focusLabel: props.focus?.taskId === task.id ? props.focus.label : null,
  });

  return (
    <div class="home">
      <header class="topbar">
        <div class="topbar__text">
          <span class="topbar__date">{dateText}</span>
        </div>
        <button
          type="button"
          class="icon-button"
          aria-label={i18n.t('goals.open')}
          onClick={props.onGoals}
        >
          <FlagIcon />
        </button>
        <button
          type="button"
          class="icon-button"
          aria-label={i18n.t('settings.open')}
          onClick={props.onSettings}
        >
          <SettingsIcon />
        </button>
      </header>

      {props.notice && <p class="notice">{props.notice}</p>}

      <div class="layout" ref={board}>
        <div
          class={`layout__today sky${allDone ? ' sky--done' : ''}${
            props.celebrating ? ' sky--celebrate' : ''
          }`}
          style={props.sky}
        >
          {props.celebrating && (
            <span class="shooting-star shooting-star--top" aria-hidden="true" />
          )}
          <section class="section" aria-labelledby="today-title">
            <div class="section__head">
              <h1 id="today-title">{i18n.t('tasks.bucket.today')}</h1>
              {total > 0 && (
                <span class="day-progress">
                  <span key={done} class="section__meta section__meta--bump">
                    {i18n.t('tasks.doneOfTotal', { done, total })}
                  </span>
                  <DayRing done={done} total={total} />
                </span>
              )}
            </div>
            {allDone && (
              <p class="sky__done" role="status">
                <span class="shooting-star" aria-hidden="true" />
                {i18n.t('tasks.allDoneToday')}
              </p>
            )}
            <div class="card" data-drop="today">
              {lists.overdue.length > 0 && (
                <>
                  <h2 class="card__label">{i18n.t('tasks.bucket.overdue')}</h2>
                  <ul class="task-list" data-drop="overdue">
                    {lists.overdue.map((task) => (
                      <TaskRow
                        key={task.id}
                        task={task}
                        goalColor={colorOf(task)}
                        {...rowProps}
                        {...focusProps(task)}
                      />
                    ))}
                  </ul>
                </>
              )}
              <ul class="task-list">
                {lists.doneToday.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    done
                    celebrate={celebrate(task)}
                    {...rowProps}
                  />
                ))}
                {lists.today.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    goalColor={colorOf(task)}
                    {...rowProps}
                    {...focusProps(task)}
                  />
                ))}
              </ul>
              {lists.today.length + lists.doneToday.length + lists.overdue.length === 0 && (
                <p class="empty">{i18n.t('tasks.emptyToday', { limit: TODAY_LIMIT })}</p>
              )}
            </div>
            {props.suggestion && props.canPlanToday && (
              <SuggestionCard
                suggestion={props.suggestion}
                today={today}
                i18n={i18n}
                onAccept={props.onPlan}
                onSkip={props.onSkipSuggestion}
              />
            )}
          </section>
          <GoalsSummary
            i18n={i18n}
            goals={props.goals}
            openSteps={props.goalSteps}
            onOpen={props.onGoals}
          />
        </div>

        <div class="layout__lists">
          <div class="capture-slot">
            <CaptureBar
              i18n={i18n}
              today={today}
              compact={phone}
              onAdd={props.onAdd}
              inputRef={props.captureRef}
              dictation={props.dictation}
              onDictationMissing={props.onDictationMissing}
            />
          </div>

          {props.review && (
            <aside class="review-card" aria-labelledby="review-card-title">
              <h2 id="review-card-title">{i18n.t('review.title')}</h2>
              <p>
                {props.review.started
                  ? i18n.plural('review.stepsLeft', props.review.stepsLeft)
                  : i18n.t('review.cardText')}
              </p>
              <div class="suggestion__actions">
                <button
                  type="button"
                  class="button button--primary button--small"
                  onClick={props.onStartReview}
                >
                  {i18n.t(props.review.started ? 'review.continue' : 'review.start')}
                </button>
                <button
                  type="button"
                  class="button button--ghost button--small"
                  onClick={props.onDismissReview}
                >
                  {i18n.t('review.later')}
                </button>
              </div>
            </aside>
          )}

          <section class="section" aria-labelledby="week-title">
            <div class="section__head">
              <h2 id="week-title">{i18n.t('tasks.bucket.week')}</h2>
            </div>
            <div class="card" data-drop="week">
              {lists.week.length > 0 ? (
                <ul class="task-list">
                  {lists.week.map((task) => (
                    <TaskRow
                      key={task.id}
                      task={task}
                      canPlan={props.canPlanToday}
                      onPlan={props.onPlan}
                      goalColor={colorOf(task)}
                      {...rowProps}
                    />
                  ))}
                </ul>
              ) : (
                <p class="empty">{i18n.t('tasks.emptyWeek')}</p>
              )}
            </div>
          </section>

          {/* Always present, so tasks can be dragged into it even when empty. */}
          {
            <details class="card later" data-drop="later">
              <summary>
                <span>
                  {i18n.t('tasks.bucket.later')}{' '}
                  <span class="later__count">· {lists.later.length}</span>
                </span>
                <ChevronIcon />
              </summary>
              <ul class="task-list">
                {lists.later.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    canPlan={props.canPlanToday}
                    onPlan={props.onPlan}
                    goalColor={colorOf(task)}
                    {...rowProps}
                  />
                ))}
              </ul>
              {lists.later.length === 0 && <p class="empty">{i18n.t('tasks.emptyLater')}</p>}
            </details>
          }

          {props.done.length > 0 && (
            <details class="card later done-list">
              <summary>
                <span>
                  {i18n.t('tasks.bucket.done')}{' '}
                  <span class="later__count">
                    · {props.done.reduce((n, d) => n + d.tasks.length, 0)}
                  </span>
                </span>
                <ChevronIcon />
              </summary>
              {props.done.map(({ day, tasks }) => (
                <section
                  key={day}
                  class="done-list__day"
                  aria-label={pastDayLabel(day, today, i18n)}
                >
                  <h3 class="done-list__heading">{pastDayLabel(day, today, i18n)}</h3>
                  <ul class="task-list">
                    {tasks.map((task) => (
                      <TaskRow
                        key={task.id}
                        task={task}
                        done
                        animated={false}
                        celebrate={celebrate(task)}
                        {...rowProps}
                      />
                    ))}
                  </ul>
                </section>
              ))}
            </details>
          )}

          {!props.review && (
            <button type="button" class="review-link" onClick={props.onStartReview}>
              <span class="review-link__title">{i18n.t('review.title')}</span>
              <span class="review-link__hint">{props.reviewHint}</span>
              <ChevronIcon />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
