import test from 'node:test';
import assert from 'node:assert/strict';
import { ScheduleDatabase } from './db.ts';
import { ReminderScheduler, evaluateUpcomingReminders } from './reminderScheduler.ts';

test('ScheduleDatabase bulkSaveEvents persists atomically and deletes cleanly', () => {
  const db = new ScheduleDatabase(':memory:');
  const saved = db.bulkSaveEvents([
    {
      id: 'b1',
      day: 'Понеділок',
      pairNumber: 1,
      timeRange: '08:30 - 09:50',
      weekType: 'both',
      subject: 'Вища математика',
      lessonType: 'Лекція',
      room: 'ауд. 305',
      teacher: '',
      category: 'Навчання',
      priority: 'medium',
      durationHours: 1.5,
      startHour: 8.5,
      confidence: 0.95,
      eventDate: null,
    },
    {
      id: 'b2',
      day: 'Середа',
      pairNumber: 2,
      timeRange: '10:05 - 11:25',
      weekType: 'numerator',
      subject: 'Бази даних',
      lessonType: 'Лабораторна',
      room: 'ауд. 210',
      teacher: '',
      category: 'Навчання',
      priority: 'medium',
      durationHours: 1.5,
      startHour: 10.08,
      confidence: 0.93,
      eventDate: null,
    },
  ]);

  assert.equal(saved.length, 2);
  assert.equal(db.listEvents().length, 2);
  assert.equal(db.deleteEvent('b1'), true);
  assert.equal(db.listEvents().length, 1);
});

test('ReminderScheduler creates deduplicated notifications for upcoming classes and deadlines', () => {
  const db = new ScheduleDatabase(':memory:');
  db.bulkSaveEvents([
    {
      id: 'cls-1',
      day: 'Вівторок',
      pairNumber: 2,
      timeRange: '10:05 - 11:25',
      weekType: 'both',
      subject: 'Машинне навчання',
      lessonType: 'Лекція',
      room: 'ауд. 401',
      teacher: '',
      category: 'Навчання',
      priority: 'medium',
      durationHours: 1.5,
      startHour: 10.08,
      confidence: 0.95,
      eventDate: null,
    },
    {
      id: 'dl-1',
      day: 'Середа',
      pairNumber: 4,
      timeRange: '14:30',
      weekType: 'both',
      subject: 'Здача курсової',
      lessonType: 'Дедлайн',
      room: 'Онлайн',
      teacher: '',
      category: 'Дедлайн',
      priority: 'high',
      durationHours: 2.0,
      startHour: 14.5,
      confidence: 0.96,
      eventDate: '2026-12-16',
    },
  ]);

  const now = new Date('2026-12-15T09:30:00');
  const alerts = evaluateUpcomingReminders(db.listEvents(), now);
  assert.equal(alerts.length, 2);

  const scheduler = new ReminderScheduler(db);
  scheduler.runOnce(now);
  scheduler.runOnce(now);
  assert.equal(db.listNotifications().length, 2);
});
