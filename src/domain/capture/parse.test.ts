import { describe, expect, it } from 'vitest';
import type { LocalDate } from '../date';
import { fold, parseCapture } from './parse';

// Sunday, December 13, 2026
const today = '2026-12-13' as LocalDate;
const en = (text: string) => parseCapture(text, today, 'en');
const es = (text: string) => parseCapture(text, today, 'es');

describe('fold', () => {
  it('keeps the same length while removing accents', () => {
    expect(fold('Mañana Sábado')).toBe('manana sabado');
    expect(fold('Mañana Sábado')).toHaveLength('Mañana Sábado'.length);
  });
});

describe('English', () => {
  it('keeps emoji and positions intact', () => {
    expect(en('🎂 Cake for Leo tomorrow')).toMatchObject({
      title: '🎂 Cake for Leo',
      due: '2026-12-14',
    });
  });

  it('leaves plain text alone', () => {
    expect(en('Water the plants')).toEqual({
      title: 'Water the plants',
      due: null,
      time: null,
      today: false,
      repeat: null,
    });
  });

  it('reads relative days', () => {
    expect(en('water plants tomorrow')).toMatchObject({ title: 'water plants', due: '2026-12-14' });
    expect(en('Call mom the day after tomorrow')).toMatchObject({
      title: 'Call mom',
      due: '2026-12-15',
    });
    expect(en('Pay rent in 3 days')).toMatchObject({ title: 'Pay rent', due: '2026-12-16' });
    expect(en('Review in two weeks')).toMatchObject({ title: 'Review', due: '2026-12-27' });
    expect(en('Plan trip next week')).toMatchObject({ title: 'Plan trip', due: '2026-12-14' });
  });

  it('plans "today" for Today instead of setting a due date', () => {
    expect(en('Reply to Ana today')).toEqual({
      title: 'Reply to Ana',
      due: null,
      time: null,
      today: true,
      repeat: null,
    });
  });

  it('reads weekdays as the next occurrence', () => {
    expect(en('Call the dentist on friday')).toMatchObject({
      title: 'Call the dentist',
      due: '2026-12-18',
    });
    expect(en('Gym sunday')).toMatchObject({ due: '2026-12-20' });
  });

  it('does not mistake ordinary words for dates', () => {
    expect(en('Buy sun cream')).toMatchObject({ title: 'Buy sun cream', due: null });
    expect(en('I may call later')).toMatchObject({ due: null });
    expect(en('Buy 2 kilos of rice')).toMatchObject({
      title: 'Buy 2 kilos of rice',
      due: null,
      time: null,
    });
  });

  it('reads calendar dates, rolling past ones into next year', () => {
    expect(en('Renew passport by dec 20')).toMatchObject({
      title: 'Renew passport',
      due: '2026-12-20',
    });
    expect(en('Taxes 15th of March')).toMatchObject({ title: 'Taxes', due: '2027-03-15' });
    expect(en('Party 12/31')).toMatchObject({ title: 'Party', due: '2026-12-31' });
    expect(en('Old thing jan 5')).toMatchObject({ due: '2027-01-05' });
  });

  it('reads times', () => {
    expect(en('Call the dentist friday at 5pm')).toMatchObject({
      title: 'Call the dentist',
      due: '2026-12-18',
      time: '17:00',
    });
    expect(en('Standup 9:30')).toMatchObject({ title: 'Standup', time: '09:30' });
    expect(en('Lunch with Sam at noon')).toMatchObject({ title: 'Lunch with Sam', time: '12:00' });
    expect(en('Meet Leo at 5')).toMatchObject({ title: 'Meet Leo', time: '17:00' });
  });
});

describe('Spanish', () => {
  it('reads relative days', () => {
    expect(es('regar las plantas mañana')).toMatchObject({
      title: 'regar las plantas',
      due: '2026-12-14',
    });
    expect(es('Llamar a mamá pasado mañana')).toMatchObject({
      title: 'Llamar a mamá',
      due: '2026-12-15',
    });
    expect(es('Pagar el alquiler en 3 días')).toMatchObject({
      title: 'Pagar el alquiler',
      due: '2026-12-16',
    });
    expect(es('Planificar la semana que viene')).toMatchObject({
      title: 'Planificar',
      due: '2026-12-14',
    });
  });

  it('does not read "a la mañana" as tomorrow', () => {
    expect(es('Correr a la mañana')).toMatchObject({ title: 'Correr a la mañana', due: null });
  });

  it('plans "hoy" for Today', () => {
    expect(es('Responder a Ana hoy')).toEqual({
      title: 'Responder a Ana',
      due: null,
      time: null,
      today: true,
      repeat: null,
    });
  });

  it('reads weekdays with or without accents', () => {
    expect(es('Dentista el viernes')).toMatchObject({ title: 'Dentista', due: '2026-12-18' });
    expect(es('Gimnasio sábado')).toMatchObject({ title: 'Gimnasio', due: '2026-12-19' });
    expect(es('Turno el miercoles que viene')).toMatchObject({ title: 'Turno', due: '2026-12-16' });
  });

  it('reads calendar dates as day/month', () => {
    expect(es('Renovar pasaporte el 20 de diciembre')).toMatchObject({
      title: 'Renovar pasaporte',
      due: '2026-12-20',
    });
    expect(es('Impuestos 15 mar')).toMatchObject({ title: 'Impuestos', due: '2027-03-15' });
    expect(es('Fiesta 31/12')).toMatchObject({ title: 'Fiesta', due: '2026-12-31' });
  });

  it('reads times', () => {
    expect(es('Turno médico martes 16hs')).toMatchObject({
      title: 'Turno médico',
      due: '2026-12-15',
      time: '16:00',
    });
    expect(es('Reunión a las 9:30')).toMatchObject({ title: 'Reunión', time: '09:30' });
    expect(es('Café a las 5 de la tarde')).toMatchObject({ title: 'Café', time: '17:00' });
    expect(es('Llamar a Leo a las 5')).toMatchObject({ title: 'Llamar a Leo', time: '17:00' });
    expect(es('Comprar 2 kilos de arroz')).toMatchObject({
      title: 'Comprar 2 kilos de arroz',
      time: null,
    });
  });
});

describe('Repeats', () => {
  it('reads English intervals, starting today unless a date is given', () => {
    expect(en('Stretch every day')).toMatchObject({
      title: 'Stretch',
      due: today,
      repeat: { unit: 'day', every: 1 },
    });
    expect(en('Pay rent every month on Dec 15')).toMatchObject({
      title: 'Pay rent',
      due: '2026-12-15',
      repeat: { unit: 'month', every: 1 },
    });
    expect(en('Water the plants every other day')).toMatchObject({
      repeat: { unit: 'day', every: 2 },
    });
    expect(en('Backup every 3 weeks')).toMatchObject({
      title: 'Backup',
      repeat: { unit: 'week', every: 3 },
    });
  });

  it('reads "every <weekday>" as weekly from the next such day', () => {
    expect(en('Gym every monday at 7pm')).toMatchObject({
      title: 'Gym',
      due: '2026-12-14',
      time: '19:00',
      repeat: { unit: 'week', every: 1 },
    });
    expect(en('Team call every sunday')).toMatchObject({ due: today });
  });

  it('reads Spanish repeats', () => {
    expect(es('Estirar todos los días')).toMatchObject({
      title: 'Estirar',
      due: today,
      repeat: { unit: 'day', every: 1 },
    });
    expect(es('Pagar el alquiler cada mes')).toMatchObject({
      title: 'Pagar el alquiler',
      repeat: { unit: 'month', every: 1 },
    });
    expect(es('Regar las plantas día por medio')).toMatchObject({
      title: 'Regar las plantas',
      repeat: { unit: 'day', every: 2 },
    });
    expect(es('Backup cada 2 semanas')).toMatchObject({ repeat: { unit: 'week', every: 2 } });
    expect(es('Fútbol todos los jueves a las 20')).toMatchObject({
      title: 'Fútbol',
      due: '2026-12-17',
      time: '20:00',
      repeat: { unit: 'week', every: 1 },
    });
    expect(es('Cumple de Ana cada año el 3 de marzo')).toMatchObject({
      due: '2027-03-03',
      repeat: { unit: 'year', every: 1 },
    });
  });

  it('does not read adjectives as repeats', () => {
    expect(en('Write the weekly report')).toMatchObject({ repeat: null, due: null });
    expect(es('Revisar el informe mensual')).toMatchObject({ repeat: null, due: null });
  });

  it('plans repeats with "today" as due today instead of planning them', () => {
    expect(en('Meditate every day today')).toMatchObject({ today: false, due: today });
  });
});
