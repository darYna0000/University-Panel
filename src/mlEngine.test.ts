import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateWorkloadLocal,
  fixOcrText,
  parseTextEventLocal,
  reconstructGridFromBoxes,
  semanticSearchLocal,
} from './mlEngine';

test('fixOcrText fixes Cyrillic homoglyphs and border noise', () => {
  assert.equal(fixOcrText('| Вища мaтемaтикa | ауд. 305 |'), 'Вища математика ауд. 305');
});

test('reconstructGridFromBoxes identifies numerator, denominator, and rooms', () => {
  const items = reconstructGridFromBoxes([
    { text: 'Понеділок', confidence: 0.99, x1: 150, y1: 20, x2: 310, y2: 50 },
    { text: 'Вівторок', confidence: 0.99, x1: 350, y1: 20, x2: 520, y2: 50 },
    { text: '1 пара', confidence: 0.98, x1: 20, y1: 115, x2: 90, y2: 145 },
    { text: 'Вища мат. Лекція ауд. 305', confidence: 0.95, x1: 140, y1: 80, x2: 320, y2: 110 },
    { text: 'Бази даних Лаб. ауд. 210 Коваль О. М.', confidence: 0.94, x1: 140, y1: 155, x2: 320, y2: 180 },
    { text: 'ООП Лекція Онлайн', confidence: 0.96, x1: 345, y1: 105, x2: 525, y2: 145 },
  ]);

  assert.equal(items.length, 3);
  assert.equal(items[0].weekType, 'numerator');
  assert.equal(items[0].subject, 'Вища математика');
  assert.equal(items[1].weekType, 'denominator');
  assert.equal(items[1].room, 'ауд. 210');
  assert.equal(items[2].subject, "Об'єктно-орієнтоване програмування");
  assert.equal(items[2].room, 'Онлайн');
});

test('parseTextEventLocal extracts date, time, room, category, and priority', () => {
  const parsed = parseTextEventLocal('Завтра о 14:30 дедлайн здачі лабораторної з баз даних в ауд. 305', '2026-12-15');
  assert.equal(parsed.category, 'Дедлайн');
  assert.equal(parsed.priority, 'high');
  assert.equal(parsed.entities.date, '2026-12-16');
  assert.equal(parsed.entities.time, '14:30');
  assert.equal(parsed.entities.room, 'ауд. 305');

  const fridayEvent = parseTextEventLocal("У п'ятницю о 14:30 дедлайн здачі лабораторної з баз даних в ауд. 305", '2026-12-15');
  assert.equal(fridayEvent.entities.date, '2026-12-18');
  assert.equal(fridayEvent.entities.eventType, 'Дедлайн');
  assert.equal(fridayEvent.entities.subject, 'Баз даних');
});

test('semanticSearchLocal ranks closest Ukrainian match first', () => {
  const hits = semanticSearchLocal(
    [
      { id: '1', docType: 'schedule', title: 'Бази даних', content: 'Лабораторна робота SQL у ауд. 305' },
      { id: '2', docType: 'note', title: 'Спортзал', content: 'Тренування ввечері' },
    ],
    'лабораторна база даних',
  );
  assert.equal(hits[0].id, '1');
  assert.ok(hits[0].score > hits[1].score);
});

test('evaluateWorkloadLocal calculates hours and burnout score', () => {
  const summary = evaluateWorkloadLocal([
    {
      id: 'e1',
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
      confidence: 0.96,
    },
  ]);
  assert.equal(summary.totalHours, 1.5);
  assert.equal(summary.riskLevel, 'low');
});
