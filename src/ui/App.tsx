import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { ParsedCapture } from '../domain/capture/parse';
import { toLocalDate, type LocalDate } from '../domain/date';
import {
  decodeFocus,
  isFinished,
  isRunning,
  remaining,
  settle,
  startFocus,
  type FocusSession,
} from '../domain/focus';
import { createBackup, readImport, type ImportPreview } from '../domain/transfer';
import {
  bucketOf,
  createTask,
  isOpen,
  moveTo,
  orderBetween,
  nextRepetition,
  TODAY_LIMIT,
  type Task,
  type TaskId,
} from '../domain/task';
import { createTranslator, type Locale, type MessageKey, type Params } from '../i18n';
import {
  canPlanToday,
  doneByDay,
  edgeOrder,
  lists as toLists,
  moveOrder,
  newTasks,
  type EditableFields,
} from '../state/tasks';
import type { Dictation, FirstStepProvider, MilestoneProvider, Sound } from '../platform/ports';
import type { KeyValueStore, Repository } from '../storage/ports';
import type { Goal } from '../domain/goal';
import {
  GUIDED_STEP,
  isReviewDue,
  stepsLeft,
  weekOf,
  type Review,
  type Weekday,
} from '../domain/review';
import type { RoutineStep } from '../domain/routine';
import { activeGoals } from '../state/goals';
import { routineList } from '../state/routine';
import { openStepsByGoal, tidyItems, weekSummary } from '../state/review-steps';
import { ReviewSheet } from './review/ReviewSheet';
import { FocusSheet } from './focus/FocusSheet';
import { clockLabel, dayLabel } from './format';
import { useTick } from './hooks/useTick';
import { suggestForToday } from '../state/suggest';
import { GoalsArea } from './goals/GoalsArea';
import { neighbourOf, ROW_SHORTCUTS, shortcutFor, stepFrom, type Shortcut } from './shortcuts';
import { Loading } from './shell/Loading';
import { TaskMenu } from './menu/TaskMenu';
import { useTaskMenu } from './hooks/useTaskMenu';
import { ShortcutsSheet } from './shell/ShortcutsSheet';
import { skyAt, skyStyle } from './sky';
import { animate, crossfade, settled } from './viewTransition';
import { Home } from './Home';
import { useHashRoute } from './hooks/useHashRoute';
import type { Zone } from './hooks/useDragBoard';
import { goalSpec, reviewSpec, routineSpec, taskSpec } from './hooks/stores';
import { useSyncedStore } from './hooks/useSyncedStore';
import { useToday } from './hooks/useToday';
import { SettingsDialog, type ThemeSetting } from './shell/SettingsDialog';
import { Toast, type ToastMessage } from './shell/Toast';
import { TaskEditor } from './tasks/TaskEditor';

export interface Settings {
  readonly locale: Locale;
  readonly theme: ThemeSetting;
  readonly reviewDay: Weekday;
  readonly sound: boolean;
}

/** `device` is browser storage used as a fallback inside Claude, where tasks would normally sync. */
export interface Repositories {
  readonly tasks: Repository<Task>;
  readonly goals: Repository<Goal>;
  readonly reviews: Repository<Review>;
  readonly routine: Repository<RoutineStep>;
}

export type StorageKind = 'artifact' | 'browser' | 'device' | 'memory';

const STORAGE_NOTICE = { device: 'storage.offline', memory: 'storage.memory' } as const;

export interface AppProps {
  /** Null while storage is still being chosen. */
  readonly repos: Repositories | null;
  readonly storage: StorageKind | null;
  readonly locales: readonly Locale[];
  readonly initialSettings: Settings;
  readonly onSettingsChange: (settings: Settings) => void;
  readonly now: () => Date;
  readonly newId: () => string;
  /** Saves a file for the user; null where the platform cannot (then the backup is copied). */
  readonly saveFile: ((filename: string, data: string) => Promise<void>) | null;
  /** Per-device values, such as a running focus timer. */
  readonly local: KeyValueStore;
  readonly dictation: Dictation | null;
  /** True where dictation can exist (inside Claude) even if this view lacks it. */
  readonly dictationExpected: boolean;
  readonly firstSteps: FirstStepProvider | null;
  readonly milestones: MilestoneProvider | null;
  readonly sound: Sound;
}

const FOCUS_KEY = 'ldh.focus';

export function App({
  sound,
  dictation,
  dictationExpected,
  firstSteps,
  milestones,
  saveFile,
  local,
  repos,
  storage,
  locales,
  initialSettings,
  onSettingsChange,
  now,
  newId,
}: AppProps) {
  const [settings, setSettings] = useState(initialSettings);
  const i18n = useMemo(() => createTranslator(settings.locale), [settings.locale]);
  const today = useToday(now);
  // The sky moves a little every minute; that is the only reason to re-render this often.
  const minute = useTick(now, true, 60_000);
  const sky = useMemo(() => {
    const at = new Date(minute);
    return skyStyle(skyAt(at.getHours() + at.getMinutes() / 60));
  }, [minute]);
  const { state, ready, dispatch } = useSyncedStore(repos?.tasks ?? null, taskSpec);
  const goals = useSyncedStore(repos?.goals ?? null, goalSpec);
  const reviews = useSyncedStore(repos?.reviews ?? null, reviewSpec);
  const routineStore = useSyncedStore(repos?.routine ?? null, routineSpec);
  const routine = useMemo(() => routineList(routineStore.state), [routineStore.state]);
  // The page appears whole, once every list is in, instead of filling in piece by piece.
  const loaded = ready && goals.ready && reviews.ready && routineStore.ready;
  const view = useMemo(() => toLists(state, today), [state, today]);
  const done = useMemo(() => doneByDay(state), [state]);
  const [menu, closeMenu] = useTaskMenu();
  const [route, go] = useHashRoute();
  useEffect(() => {
    sound.setEnabled(settings.sound);
  }, [sound, settings.sound]);
  const [showReview, setShowReview] = useState(false);
  const [reviewDismissed, setReviewDismissed] = useState(false);
  const thisWeek = reviews.state.reviews.get(weekOf(today));
  const routineIds = routine.map((step) => step.id);
  const reviewDue =
    reviews.ready &&
    routineStore.ready &&
    !reviewDismissed &&
    isReviewDue(today, settings.reviewDay, thisWeek, routineIds);
  const tickReview = (step: string, on: boolean) =>
    reviews.dispatch({
      type: 'tick',
      week: weekOf(today),
      step,
      on,
      at: now().toISOString(),
      day: today,
    });
  const active = useMemo(() => activeGoals(goals.state), [goals.state]);
  const goalColors = useMemo(() => new Map(active.map((g) => [g.id as string, g.color])), [active]);
  const [editing, setEditing] = useState<TaskId | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [wantsNewGoal, setWantsNewGoal] = useState(false);
  /** A moment of celebration on the sky, after the whole weekly review. */
  const [celebrating, setCelebrating] = useState(false);
  useEffect(() => {
    if (!celebrating) return;
    const timer = setTimeout(() => {
      setCelebrating(false);
    }, 2000);
    return () => {
      clearTimeout(timer);
    };
  }, [celebrating]);
  /** The task completed a moment ago, so its row celebrates once. */
  const [justCompleted, setJustCompleted] = useState<string | null>(null);
  useEffect(() => {
    if (justCompleted === null) return;
    const timer = setTimeout(() => {
      setJustCompleted(null);
    }, 1500);
    return () => {
      clearTimeout(timer);
    };
  }, [justCompleted]);
  const newGoalOpened = useCallback(() => {
    setWantsNewGoal(false);
  }, []);
  /** The latest change that can be undone, for Z as well as the toast. */
  const lastUndoRef = useRef<(() => void) | null>(null);
  const [toast, setToast] = useState<(ToastMessage & { undo?: () => void }) | null>(null);
  const captureRef = useRef<HTMLInputElement>(null);
  const [focus, setFocusState] = useState<FocusSession | null>(() =>
    decodeFocus(local.get(FOCUS_KEY)),
  );
  const [showFocus, setShowFocus] = useState(false);
  const [skipped, setSkipped] = useState<ReadonlySet<TaskId>>(new Set());
  const suggestion = useMemo(() => suggestForToday(view, today, skipped), [view, today, skipped]);
  const focusRunning = focus !== null && isRunning(focus);
  const time = useTick(now, focusRunning || showFocus, showFocus ? 250 : 1000);
  const focusTask = focus ? state.tasks.get(focus.taskId) : undefined;

  const setFocus = useCallback(
    (session: FocusSession | null) => {
      setFocusState(session);
      local.set(FOCUS_KEY, session);
    },
    [local],
  );

  /** Shows a message; with `undo`, offers to take the last change back. */
  const say = useCallback(
    (text: string, undo?: () => void) => {
      lastUndoRef.current = undo ?? null;
      setToast({
        id: Date.now(),
        text,
        ...(undo ? { undoLabel: i18n.t('toast.undo'), undo } : {}),
      });
    },
    [i18n],
  );
  const undoTasks = useCallback(() => {
    dispatch({ type: 'undo' });
  }, [dispatch]);
  const undoGoals = useCallback(() => {
    goals.dispatch({ type: 'undo' });
  }, [goals]);
  const notify = useCallback(
    (key: MessageKey, undoable = false, params?: Params) => {
      say(i18n.t(key, params), undoable ? undoTasks : undefined);
    },
    [say, i18n, undoTasks],
  );

  const toDay = (iso: string) => {
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? null : toLocalDate(date);
  };

  const data = {
    preview: (text: string) => readImport(JSON.parse(text) as unknown, toDay),
    countNew: (preview: ImportPreview) => {
      const fresh = newTasks(state, preview.tasks);
      const open = fresh.filter(isOpen).length;
      const goalsNew = preview.goals.filter((g) => !goals.state.goals.has(g.id)).length;
      return { open, done: fresh.length - open, goals: goalsNew };
    },
    onImport: (preview: ImportPreview) => {
      const tasksAdded = dispatch({ type: 'import', tasks: preview.tasks });
      const goalsAdded = goals.dispatch({ type: 'import', goals: preview.goals });
      reviews.dispatch({ type: 'import', reviews: preview.reviews });
      routineStore.dispatch({ type: 'import', steps: preview.routine });
      setShowSettings(false);
      const counts = data.countNew(preview);
      const text = [
        tasksAdded ? i18n.plural('toast.imported', counts.open + counts.done) : '',
        goalsAdded ? i18n.plural('toast.importedGoals', counts.goals) : '',
      ]
        .filter(Boolean)
        .join(' ');
      say(text, () => {
        if (tasksAdded) undoTasks();
        if (goalsAdded) undoGoals();
      });
    },
    backupMode: saveFile ? ('download' as const) : ('copy' as const),
    onBackup: async () => {
      const backup = JSON.stringify(
        createBackup(
          {
            tasks: [...state.tasks.values()],
            goals: [...goals.state.goals.values()],
            reviews: [...reviews.state.reviews.values()],
            routine,
          },
          now().toISOString(),
        ),
      );
      if (saveFile) await saveFile(`lo-de-hoy-${today}.json`, backup);
      else await navigator.clipboard.writeText(backup);
    },
  };

  // A finished timer stops at zero (and says so once); a session whose task is gone ends.
  useEffect(() => {
    if (!focus) return;
    if (ready && (!focusTask || !isOpen(focusTask))) {
      setFocus(null);
      setShowFocus(false);
    } else if (isRunning(focus) && isFinished(focus, time)) {
      setFocus(settle(focus, time));
      sound.play('chime');
      if (!showFocus) notify('focus.started');
    }
  }, [focus, focusTask, ready, time, showFocus, setFocus, notify, sound]);

  const openFocus = (task: Task) => {
    if (focus?.taskId !== task.id) setFocus(startFocus(task.id));
    setShowFocus(true);
  };

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const changeSettings = (next: Settings) => {
    setSettings(next);
    onSettingsChange(next);
  };

  const add = (parsed: ParsedCapture) => {
    const room = canPlanToday(state, today);
    const base = createTask({
      id: newId() as TaskId,
      title: parsed.title,
      createdAt: now().toISOString(),
      due: parsed.due,
      time: parsed.time,
      repeat: parsed.repeat && parsed.due ? { ...parsed.repeat, start: parsed.due } : null,
      order: edgeOrder(view.week, 'top'),
    });
    const task: Task = parsed.today && room ? { ...base, plannedFor: today } : base;
    animate(() => dispatch({ type: 'add', task }));
    sound.play('add');
    if (parsed.today && !room) notify('capture.todayFull', true);
    else {
      const bucket = bucketOf(task, today);
      notify(
        bucket === 'today'
          ? 'capture.addedToday'
          : bucket === 'later'
            ? 'capture.addedLater'
            : 'capture.addedWeek',
        true,
      );
    }
  };

  const toggle = (task: Task) => {
    if (task.completedAt === null) {
      sound.play('check');
      const action = {
        type: 'complete',
        id: task.id,
        at: now().toISOString(),
        day: today,
        nextId: newId() as TaskId,
      } as const;
      animate(() => {
        dispatch(action);
        setJustCompleted(task.id);
      });
      const next = task.repeat ? nextRepetition(task, task.id, '', today) : null;
      if (next?.due)
        notify('toast.completedRepeat', true, { when: dayLabel(next.due, today, i18n) });
      else notify('toast.completed', true);
    } else {
      sound.play('uncheck');
      animate(() => dispatch({ type: 'reopen', id: task.id }));
    }
  };

  const plan = (task: Task) => {
    if (!canPlanToday(state, today)) {
      notify('tasks.todayFull', false, { limit: TODAY_LIMIT });
      return;
    }
    animate(() => {
      if (dispatch({ type: 'planToday', id: task.id, today })) notify('toast.planned', true);
    });
  };

  const editingTask = editing ? state.tasks.get(editing) : undefined;
  const isToday = editingTask ? bucketOf(editingTask, today) === 'today' : false;

  /** Animated by default; a drop is not, since the row is already where the pointer left it. */
  const reorder = (list: readonly Task[], id: TaskId, index: number, glide = true) => {
    const order = moveOrder(list, id, index);
    if (order === null) return;
    const change = () => dispatch({ type: 'reorder', id, order });
    if (glide) animate(change);
    else change();
  };

  /** A step toward a goal: a task linked to it, at the end of this week's list. */
  const addGoalStep = (goal: Goal, title: string) =>
    dispatch({
      type: 'add',
      task: createTask({
        id: newId() as TaskId,
        title,
        createdAt: now().toISOString(),
        goalId: goal.id,
        order: edgeOrder(view.week, 'bottom'),
      }),
    });

  const listOf = (zone: Zone) => view[zone];

  const canDrop = (id: string, from: Zone, to: Zone) => {
    if (from === to) return true;
    const task = state.tasks.get(id as TaskId);
    if (!task || to === 'overdue') return false;
    if (to === 'today' && !canPlanToday(state, today)) return false;
    return moveTo(task, to, today) !== null;
  };

  const drop = (id: string, from: Zone, to: Zone, index: number) => {
    if (from === to) {
      reorder(listOf(to), id as TaskId, index, false);
      return;
    }
    if (to === 'overdue') return;
    const task = state.tasks.get(id as TaskId);
    const dest = listOf(to);
    const order = orderBetween(dest[index - 1]?.order, dest[index]?.order);
    if (!task || !dispatch({ type: 'move', id: task.id, to, order, today })) return;
    const postponed = to === 'week' && task.due !== null && task.due <= today;
    notify(
      to === 'today'
        ? 'toast.planned'
        : to === 'later'
          ? 'toast.parked'
          : postponed
            ? 'toast.postponed'
            : 'toast.toWeek',
      true,
    );
  };

  const move = (task: Task, direction: -1 | 1) => {
    const list = [view.overdue, view.today, view.week, view.later].find((l) => l.includes(task));
    const index = list?.indexOf(task) ?? -1;
    if (list && index >= 0) reorder(list, task.id, index + direction);
  };

  /** Open task rows in screen order, as navigated with J and K. */
  const rowIds = () =>
    [...document.querySelectorAll<HTMLElement>('.task-row[data-id]:not(.task-row--done)')]
      .filter((row) => !row.closest('details:not([open])'))
      .map((row) => row.dataset.id ?? '');
  const focusRow = (id: string | null) => {
    if (id === null) return;
    // After the change has rendered, so the row is where it now belongs.
    void settled().then(() => {
      document
        .querySelector<HTMLElement>(`.task-row[data-id="${CSS.escape(id)}"] .task-row__body`)
        ?.focus();
    });
  };

  const toggleToday = (task: Task) => {
    if (bucketOf(task, today) !== 'today') {
      plan(task);
      return;
    }
    const postponed = task.due !== null && task.due <= today;
    animate(() => {
      dispatch({ type: 'unplan', id: task.id, today });
      notify(postponed ? 'toast.postponed' : 'toast.unplanned', true);
    });
  };

  const toggleLater = (task: Task) => {
    const to = bucketOf(task, today) === 'later' ? 'week' : 'later';
    const order = edgeOrder(view[to], 'top');
    animate(() => {
      if (dispatch({ type: 'move', id: task.id, to, order, today }))
        notify(to === 'later' ? 'toast.parked' : 'toast.toWeek', true);
    });
  };

  const remove = (task: Task) => {
    animate(() => {
      dispatch({ type: 'remove', id: task.id });
      notify('toast.deleted', true);
    });
  };

  /** Changes from the quick menu that keep the task where the person can see it. */
  const setDate = (task: Task, due: LocalDate | null) => {
    animate(() => {
      // A new date replaces having picked it for today or parked it.
      const changes = { due, someday: false, ...(due ? { plannedFor: null } : { time: null }) };
      if (!dispatch({ type: 'update', id: task.id, changes })) return;
      if (due) notify('toast.dated', true, { when: dayLabel(due, today, i18n) });
      else notify('toast.undated', true);
    });
  };
  const setGoal = (task: Task, goal: Goal | null) => {
    if (!dispatch({ type: 'update', id: task.id, changes: { goalId: goal?.id ?? null } })) return;
    if (goal) notify('toast.linked', true, { title: goal.title });
    else notify('toast.unlinked', true);
  };
  const menuTask = menu ? state.tasks.get(menu.taskId as TaskId) : undefined;

  const runShortcut = (shortcut: Shortcut, rowId: string | null) => {
    const task = rowId ? state.tasks.get(rowId as TaskId) : undefined;
    const open = task && isOpen(task) ? task : undefined;
    if (ROW_SHORTCUTS.has(shortcut) && !open) return false;
    const leaving = rowId ? neighbourOf(rowIds(), rowId) : null;
    switch (shortcut) {
      case 'capture':
        if (route !== 'home') return false;
        captureRef.current?.focus();
        return true;
      case 'next':
      case 'previous': {
        const id = stepFrom(rowIds(), rowId, shortcut === 'next' ? 1 : -1);
        focusRow(id);
        return id !== null;
      }
      case 'complete':
        if (open) toggle(open);
        focusRow(leaving);
        return true;
      case 'toggleToday':
        if (open) toggleToday(open);
        focusRow(rowId);
        return true;
      case 'toggleLater':
        if (open) toggleLater(open);
        focusRow(rowId);
        return true;
      case 'moveUp':
      case 'moveDown':
        if (open) move(open, shortcut === 'moveUp' ? -1 : 1);
        focusRow(rowId);
        return true;
      case 'delete':
        if (open) remove(open);
        focusRow(leaving);
        return true;
      case 'focus': {
        const target = open && bucketOf(open, today) === 'today' ? open : view.today[0];
        if (target) openFocus(target);
        return target !== undefined;
      }
      case 'undo':
        if (!lastUndoRef.current) return false;
        lastUndoRef.current();
        lastUndoRef.current = null;
        setToast(null);
        return true;
      case 'review':
        setShowReview(true);
        return true;
      case 'newGoal':
        go('goals');
        setWantsNewGoal(true);
        return true;
      case 'help':
        setShowShortcuts(true);
        return true;
    }
  };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable]')) return;
      if (document.querySelector('dialog[open], [role="menu"]')) return;
      const shortcut = shortcutFor(event);
      if (!shortcut) return;
      const rowId =
        target?.closest<HTMLElement>('.task-row[data-id]:not(.task-row--done)')?.dataset.id ?? null;
      if (runShortcut(shortcut, rowId)) event.preventDefault();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  });

  return (
    <>
      {!loaded ? (
        <Loading label={i18n.t('storage.loading')} />
      ) : route === 'goals' ? (
        <GoalsArea
          i18n={i18n}
          today={today}
          now={now}
          newId={newId}
          milestones={milestones}
          goals={goals.state}
          openNew={wantsNewGoal}
          onNewOpened={newGoalOpened}
          dispatchGoal={(action) => {
            const changed = goals.dispatch(action);
            if (changed && (action.type === 'reachMilestone' || action.type === 'achieve'))
              sound.play('milestone');
            return changed;
          }}
          lists={view}
          dispatchTask={dispatch}
          say={(text, target) => {
            say(text, target === 'tasks' ? undoTasks : target === 'goals' ? undoGoals : undefined);
          }}
          onBack={() => {
            go('home');
          }}
          onReview={() => {
            setShowReview(true);
          }}
          onToggleTask={toggle}
          onOpenTask={(task) => {
            setEditing(task.id);
          }}
        />
      ) : (
        <Home
          i18n={i18n}
          today={today}
          lists={view}
          canPlanToday={canPlanToday(state, today)}
          notice={
            storage === 'device' || storage === 'memory' ? i18n.t(STORAGE_NOTICE[storage]) : null
          }
          captureRef={captureRef}
          onAdd={add}
          onToggle={toggle}
          onOpen={(task) => {
            setEditing(task.id);
          }}
          onPlan={plan}
          onDrop={drop}
          canDrop={canDrop}
          onFocus={openFocus}
          onSwipe={(id, action) => {
            const task = state.tasks.get(id as TaskId);
            if (!task || !isOpen(task)) return;
            if (action === 'complete') toggle(task);
            else remove(task);
          }}
          dictation={dictation}
          onDictationMissing={
            dictationExpected
              ? () => {
                  say(i18n.t('capture.micUnavailable'));
                }
              : undefined
          }
          suggestion={suggestion}
          onSkipSuggestion={(task) => {
            setSkipped((prev) => new Set([...prev, task.id]));
          }}
          focus={
            focus && focusRunning && !isFinished(focus, time)
              ? { taskId: focus.taskId, label: clockLabel(remaining(focus, time)) }
              : null
          }
          onSettings={() => {
            setShowSettings(true);
          }}
          onGoals={() => {
            go('goals');
          }}
          goalColors={goalColors}
          sky={sky}
          done={done}
          justCompleted={justCompleted}
          celebrating={celebrating}
          goals={active}
          goalSteps={openStepsByGoal(view)}
          review={
            reviewDue
              ? {
                  started: thisWeek !== undefined,
                  stepsLeft: stepsLeft(thisWeek, routineIds).length,
                }
              : null
          }
          reviewHint={
            stepsLeft(thisWeek, routineIds).length === 0
              ? i18n.t('review.doneThisWeek')
              : thisWeek
                ? i18n.plural('review.stepsLeft', stepsLeft(thisWeek, routineIds).length)
                : i18n.t('review.onDay', {
                    // 4 January 2026 was a Sunday, so this lands on the review weekday.
                    day: i18n.date(new Date(2026, 0, 4 + settings.reviewDay), { weekday: 'long' }),
                  })
          }
          onStartReview={() => {
            setShowReview(true);
          }}
          onDismissReview={() => {
            setReviewDismissed(true);
          }}
        />
      )}
      {editingTask && (
        <TaskEditor
          key={editingTask.id}
          task={editingTask}
          i18n={i18n}
          today={today}
          firstSteps={firstSteps}
          goals={active}
          isToday={isToday}
          canPlanToday={canPlanToday(state, today)}
          onSave={(changes: Partial<EditableFields>) => {
            dispatch({ type: 'update', id: editingTask.id, changes });
            setEditing(null);
          }}
          onDelete={() => {
            remove(editingTask);
            setEditing(null);
          }}
          onTogglePlan={() => {
            toggleToday(editingTask);
            setEditing(null);
          }}
          onMove={(direction) => {
            move(editingTask, direction);
          }}
          onClose={() => {
            setEditing(null);
          }}
        />
      )}
      {showFocus && focus && focusTask && (
        <FocusSheet
          task={focusTask}
          session={focus}
          i18n={i18n}
          time={time}
          onChange={setFocus}
          onDone={() => {
            setShowFocus(false);
            setFocus(null);
            toggle(focusTask);
          }}
          onClose={() => {
            setShowFocus(false);
            if (focus.elapsedMs === 0 && focus.startedAt === null) setFocus(null);
          }}
        />
      )}
      {showReview && (
        <ReviewSheet
          i18n={i18n}
          summary={weekSummary(state, goals.state, weekOf(today))}
          tidy={tidyItems(view, today)}
          goals={active}
          plannedSteps={openStepsByGoal(view)}
          routine={routine}
          ticked={new Set(thisWeek?.ticked ?? [])}
          onTick={(step, on) => {
            if (on) sound.play('check');
            tickReview(step.id, on);
          }}
          today={today}
          onDecide={(task, decision) => {
            if (decision.kind === 'keep') return;
            if (decision.kind === 'drop') {
              dispatch({ type: 'remove', id: task.id });
              return;
            }
            dispatch({
              type: 'update',
              id: task.id,
              changes: {
                someday: decision.kind === 'later',
                due: decision.kind === 'date' ? decision.due : null,
                decidedOn: today,
              },
            });
          }}
          onUndoDecision={() => {
            dispatch({ type: 'undo' });
          }}
          onSetMilestone={(goal, title) => {
            goals.dispatch({ type: 'update', id: goal.id, changes: { nextMilestone: title } });
          }}
          onAddStep={(goal, title) => {
            addGoalStep(goal, title);
          }}
          onFinish={() => {
            tickReview(GUIDED_STEP, true);
            setShowReview(false);
            sound.play('milestone');
            const left = stepsLeft(thisWeek, routineIds).filter((id) => id !== GUIDED_STEP);
            say(i18n.t(left.length ? 'review.toast.forNow' : 'review.toast.done'));
            if (!left.length) setCelebrating(true);
          }}
          onClose={() => {
            setShowReview(false);
          }}
        />
      )}
      {showSettings && (
        <SettingsDialog
          i18n={i18n}
          locales={locales}
          theme={settings.theme}
          onLocale={(locale) => {
            crossfade(() => {
              changeSettings({ ...settings, locale });
            });
          }}
          onTheme={(theme) => {
            crossfade(() => {
              changeSettings({ ...settings, theme });
            });
          }}
          sound={settings.sound}
          onSound={(on) => {
            changeSettings({ ...settings, sound: on });
          }}
          routine={{
            i18n,
            steps: routine,
            onAdd: (title) => {
              routineStore.dispatch({ type: 'add', id: newId(), title });
            },
            onRename: (id, title) => {
              routineStore.dispatch({ type: 'rename', id, title });
            },
            onRemove: (id) => {
              routineStore.dispatch({ type: 'remove', id });
            },
            onMove: (id, direction) => {
              routineStore.dispatch({ type: 'move', id, direction });
            },
          }}
          reviewDay={settings.reviewDay}
          onReviewDay={(reviewDay) => {
            changeSettings({ ...settings, reviewDay });
          }}
          data={data}
          onShortcuts={() => {
            setShowSettings(false);
            setShowShortcuts(true);
          }}
          onClose={() => {
            setShowSettings(false);
          }}
        />
      )}
      {showShortcuts && (
        <ShortcutsSheet
          i18n={i18n}
          onClose={() => {
            setShowShortcuts(false);
          }}
        />
      )}
      {menu && menuTask && (
        <TaskMenu
          key={`${menu.taskId}-${String(menu.x)}-${String(menu.y)}`}
          i18n={i18n}
          today={today}
          task={menuTask}
          x={menu.x}
          y={menu.y}
          canPlanToday={canPlanToday(state, today)}
          goals={active}
          onToggle={() => {
            toggle(menuTask);
          }}
          onToggleToday={() => {
            toggleToday(menuTask);
          }}
          onToggleLater={() => {
            toggleLater(menuTask);
          }}
          onDate={(due) => {
            setDate(menuTask, due);
          }}
          onGoal={(goal) => {
            setGoal(menuTask, goal);
          }}
          onFocus={() => {
            openFocus(menuTask);
          }}
          onDelete={() => {
            remove(menuTask);
          }}
          onClose={(refocus) => {
            closeMenu();
            if (refocus) focusRow(menu.taskId);
          }}
        />
      )}
      <Toast
        toast={toast}
        onUndo={() => {
          toast?.undo?.();
          setToast(null);
        }}
        onDismiss={dismissToast}
      />
    </>
  );
}
