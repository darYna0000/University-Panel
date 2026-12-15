import test from 'node:test';
import assert from 'node:assert/strict';
import { generateIcsCalendar } from './icsExporter.ts';
import type { PersistedEvent } from './db.ts';

test('generateIcsCalendar produces RFC 5545 VCALENDAR with weekly and biweekly rules', () => {
  const events: PersistedEvent[] = [
    {
      id: 'ev-1',
      day: 'Понеділок',
      pairNumber: 1,
      timeRange: '08:30 - 09:50',
      weekType: 'numerator',
      subject: 'Вища математика',
      lessonType: 'Лекція',
      room: 'ауд. 305',
      teacher: 'Іванов І. І.',
      category: 'Навчання',
      priority: 'medium',
      durationHours: 1.5,
      startHour: 8.5,
      confidence: 0.95,
      eventDate: null,
    },
    {
      id: 'ev-2',
      day: 'Вівторок',
      pairNumber: 2,
      timeRange: '10:05 - 11:25',
      weekType: 'both',
      subject: 'Бази даних, SQL; основи',
      lessonType: 'Лабораторна',
      room: 'ауд. 210',
      teacher: '',
      category: 'Навчання',
      priority: 'medium',
      durationHours: 1.5,
      startHour: 10.08,
      confidence: 0.96,
      eventDate: null,
    },
  ];

  const ics = generateIcsCalendar(events, new Date('2026-12-15T08:00:00Z'));

  assert.ok(ics.includes('BEGIN:VCALENDAR'));
  assert.ok(ics.includes('END:VCALENDAR'));
  assert.ok(ics.includes('RRULE:FREQ=WEEKLY;INTERVAL=2;COUNT=8'));
  assert.ok(ics.includes('RRULE:FREQ=WEEKLY;COUNT=16'));
  assert.ok(ics.includes('SUMMARY:Бази даних\\, SQL\\; основи (Лабораторна)'));
  assert.ok(ics.includes('LOCATION:ауд. 305'));
  assert.ok(ics.includes('BEGIN:VALARM'));
});
