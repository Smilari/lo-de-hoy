import { describe, expect, it } from 'vitest';
import type { LocalDate } from '../date';
import { createGoal, type GoalId } from '../goal';
import { createTask, type TaskId } from '../task';
import { createBackup, readImport } from '.';

const toDay = (iso: string) => iso.slice(0, 10) as LocalDate;

const ldh = (tareas: unknown[]) => ({ app: 'Lo de Hoy', version: 3, tareas, objetivos: [] });
const base = {
  id: 'mx1',
  t: 'Pago BBVA',
  creada: '2026-12-08T02:13:29.012Z',
  abierta: true,
  soltada: false,
  due: null,
  hora: '',
  rep: '',
  dia: null,
  hoy: null,
  luego: false,
  paso: '',
  nota: '',
};

describe('readImport: previous Lo de Hoy', () => {
  it('maps open tasks with their fields', () => {
    const preview = readImport(
      ldh([
        {
          ...base,
          due: '2026-12-20',
          hora: '09:30',
          paso: 'Abrir la app',
          nota: 'cuota 3',
          obj: 'o-pais',
          orden: 5,
        },
      ]),
      toDay,
    );
    expect(preview?.source).toBe('legacy');
    expect(preview?.tasks[0]).toMatchObject({
      id: 'mx1',
      title: 'Pago BBVA',
      due: '2026-12-20',
      time: '09:30',
      firstStep: 'Abrir la app',
      note: 'cuota 3',
      goalId: 'o-pais',
      order: 5,
      completedAt: null,
      repeat: null,
    });
  });

  it('keeps completions, and leaves out tasks that were let go', () => {
    const preview = readImport(
      ldh([
        { ...base, id: 'a', abierta: false, fin: '2026-12-09T15:10:05.021Z' },
        { ...base, id: 'b', abierta: false, soltada: true, fin: '2026-12-09T15:10:05.021Z' },
        { id: 'broken' },
      ]),
      toDay,
    );
    expect(preview?.tasks.map((t) => [t.id, t.completedOn])).toEqual([['a', '2026-12-09']]);
    expect(preview?.skipped).toBe(1);
    expect(preview?.invalid).toBe(1);
  });

  it('reads repeats and anchors month-end days', () => {
    const preview = readImport(
      ldh([
        { ...base, id: 'w', due: '2026-12-17', rep: 'semana' },
        { ...base, id: 'm', due: '2027-02-28', rep: 'mes', dia: 31 },
        { ...base, id: 'y', due: '2027-03-03', rep: 'año' },
      ]),
      toDay,
    );
    expect(preview?.tasks.map((t) => t.repeat)).toEqual([
      { unit: 'week', every: 1, start: '2026-12-17' },
      { unit: 'month', every: 1, start: '2027-01-31' },
      { unit: 'year', every: 1, start: '2027-03-03' },
    ]);
  });
});

describe('readImport: Lo de Hoy goals and reviews', () => {
  it('maps goals with their milestones and reviews by week', () => {
    const preview = readImport(
      {
        app: 'Lo de Hoy',
        tareas: [],
        objetivos: [
          {
            id: 'o-pais',
            t: 'Irme del país',
            creada: '2026-12-13T15:48:01.000Z',
            cuando: '',
            estado: 'activo',
            hito: 'Proyecto Canadá',
            hitos: [{ t: 'Pasaporte', fin: '2026-11-20T10:00:00Z' }],
            para: '',
            plan: '',
            traba: '',
            color: 1,
          },
          { id: 'o-mudarme', t: 'Mudarme solo', creada: 'x', cuando: '2027', estado: 'logrado' },
        ],
        repaso: {
          '2026-12-06': { tareas: true, mail: false, finanzas: true },
          '2026-11-29': { tareas: false },
        },
      },
      toDay,
    );
    expect(preview?.goals[0]).toMatchObject({
      id: 'o-pais',
      title: 'Irme del país',
      targetYear: null,
      nextMilestone: 'Proyecto Canadá',
      milestones: [{ title: 'Pasaporte', reachedOn: '2026-11-20' }],
      color: 1,
      achievedAt: null,
    });
    expect(preview?.goals[1]).toMatchObject({ targetYear: 2027, achievedAt: 'x' });
    expect(preview?.reviews).toEqual([
      {
        id: '2026-11-30',
        doneAt: '2026-12-06T12:00:00.000Z',
        doneOn: '2026-12-06',
        ticked: ['guided', 'finanzas'],
      },
    ]);
    expect(preview?.routine.map((s) => s.id)).toEqual(['mail', 'limpieza', 'finanzas']);
  });
});

describe('readImport: backup', () => {
  it('round-trips a backup', () => {
    const task = createTask({
      id: 't1' as TaskId,
      title: 'Call',
      createdAt: '2026-12-01T10:00:00Z',
    });
    const goal = createGoal({ id: 'g1' as GoalId, title: 'Move', createdAt: 'x', color: 1 });
    const review = {
      id: '2026-12-07' as LocalDate,
      doneAt: 'x',
      doneOn: '2026-12-13' as LocalDate,
      ticked: ['mail'],
    };
    const routine = [{ id: 'mail', title: 'Empty the inbox', order: 1 }];
    const content = { tasks: [task], goals: [goal], reviews: [review], routine };
    const file = JSON.parse(
      JSON.stringify(createBackup(content, '2026-12-13T10:00:00Z')),
    ) as unknown;
    expect(readImport(file, toDay)).toEqual({
      source: 'backup',
      ...content,
      skipped: 0,
      invalid: 0,
    });
  });

  it('returns null for files it does not know', () => {
    expect(readImport({ hello: 'world' }, toDay)).toBeNull();
    expect(readImport({ app: 'moss', tasks: [] }, toDay)).toBeNull();
    expect(readImport(null, toDay)).toBeNull();
  });
});
