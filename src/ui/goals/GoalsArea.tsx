import { useEffect, useMemo, useState } from 'preact/hooks';
import type { LocalDate } from '../../domain/date';
import { createGoal, freeColor, type Goal, type GoalId } from '../../domain/goal';
import { createTask, type Task, type TaskId } from '../../domain/task';
import type { Translator } from '../../i18n';
import { achievedGoals, activeGoals, type GoalAction, type GoalState } from '../../state/goals';
import { canAddGoal } from '../../domain/goal';
import { edgeOrder, type Lists, type TaskAction } from '../../state/tasks';
import type { MilestoneProvider } from '../../platform/ports';
import { GoalEditor } from './GoalEditor';
import { GoalsScreen } from './GoalsScreen';

export interface GoalsAreaProps {
  readonly i18n: Translator;
  readonly today: LocalDate;
  readonly now: () => Date;
  readonly newId: () => string;
  readonly goals: GoalState;
  /** A new goal was asked for from elsewhere (the O shortcut); `onNewOpened` clears it. */
  readonly openNew: boolean;
  readonly onNewOpened: () => void;
  readonly dispatchGoal: (action: GoalAction) => boolean;
  readonly lists: Lists;
  readonly dispatchTask: (action: TaskAction) => boolean;
  /** Shows a message; `undo` names which store the change can be undone in. */
  readonly say: (text: string, undo?: 'tasks' | 'goals') => void;
  readonly onBack: () => void;
  readonly onReview: () => void;
  readonly onToggleTask: (task: Task) => void;
  readonly onOpenTask: (task: Task) => void;
  readonly milestones: MilestoneProvider | null;
}

/** The goals screen and its editor, with the actions they trigger. */
export function GoalsArea(props: GoalsAreaProps) {
  const { i18n, today, now, newId, goals, dispatchGoal, lists, dispatchTask, say } = props;
  const [editing, setEditing] = useState<GoalId | 'new' | null>(null);
  const all = [...goals.goals.values()];
  const editingGoal = editing && editing !== 'new' ? goals.goals.get(editing) : undefined;
  const canAdd = canAddGoal(all);
  const { openNew, onNewOpened } = props;
  useEffect(() => {
    if (!openNew) return;
    if (canAdd) setEditing('new');
    onNewOpened();
  }, [openNew, canAdd, onNewOpened]);

  const steps = useMemo(() => {
    const byGoal = new Map<string, Task[]>();
    for (const task of [...lists.overdue, ...lists.today, ...lists.week, ...lists.later]) {
      if (task.goalId === null) continue;
      byGoal.set(task.goalId, [...(byGoal.get(task.goalId) ?? []), task]);
    }
    return byGoal;
  }, [lists]);

  const stamp = () => now().toISOString();

  return (
    <>
      <GoalsScreen
        i18n={i18n}
        today={today}
        active={activeGoals(goals)}
        achieved={achievedGoals(goals)}
        steps={steps}
        canAdd={canAdd}
        onBack={props.onBack}
        onReview={props.onReview}
        onNew={() => {
          setEditing('new');
        }}
        onEdit={(goal: Goal) => {
          setEditing(goal.id);
        }}
        onReachMilestone={(goal) => {
          if (dispatchGoal({ type: 'reachMilestone', id: goal.id, at: stamp(), day: today }))
            say(i18n.t('goals.toast.milestone'), 'goals');
        }}
        onUnreachMilestone={(goal, reachedAt) => {
          if (dispatchGoal({ type: 'unreachMilestone', id: goal.id, reachedAt }))
            say(i18n.t('goals.toast.unreached'), 'goals');
        }}
        onAddStep={(goal, title) => {
          const task = createTask({
            id: newId() as TaskId,
            title,
            createdAt: stamp(),
            goalId: goal.id,
            order: edgeOrder(lists.week, 'bottom'),
          });
          if (dispatchTask({ type: 'add', task })) say(i18n.t('goals.toast.stepAdded'), 'tasks');
        }}
        onReactivate={(goal) => {
          dispatchGoal({ type: 'reactivate', id: goal.id });
        }}
        onToggleTask={props.onToggleTask}
        onOpenTask={props.onOpenTask}
      />
      {editing && (editing === 'new' || editingGoal) && (
        <GoalEditor
          key={editing}
          goal={editingGoal ?? null}
          i18n={i18n}
          currentYear={Number(today.slice(0, 4))}
          milestones={props.milestones}
          onSave={(fields) => {
            if (editingGoal) {
              dispatchGoal({ type: 'update', id: editingGoal.id, changes: fields });
              say(i18n.t('goals.toast.saved'));
            } else {
              const goal = createGoal({
                id: newId() as GoalId,
                createdAt: stamp(),
                color: freeColor(all),
                ...fields,
              });
              if (dispatchGoal({ type: 'add', goal })) say(i18n.t('goals.toast.added'));
            }
            setEditing(null);
          }}
          onAchieve={() => {
            if (editingGoal)
              dispatchGoal({ type: 'achieve', id: editingGoal.id, at: stamp(), day: today });
            setEditing(null);
            say(i18n.t('goals.toast.achieved'), 'goals');
          }}
          onDelete={() => {
            if (editingGoal) dispatchGoal({ type: 'remove', id: editingGoal.id });
            setEditing(null);
            say(i18n.t('goals.toast.deleted'), 'goals');
          }}
          onClose={() => {
            setEditing(null);
          }}
        />
      )}
    </>
  );
}
