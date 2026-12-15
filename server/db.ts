import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { EventCategory, EventPriority, ScheduleItem, SearchDoc, WeekType } from '../src/mlEngine.ts';

export interface PersistedEvent extends ScheduleItem {
  eventDate?: string | null;
  createdAt?: string;
}

export interface PersistedNote extends SearchDoc {
  createdAt?: string;
}

export interface NotificationItem {
  id: string;
  eventId: string;
  title: string;
  message: string;
  kind: 'class_soon' | 'deadline_soon';
  triggerAt: string;
  createdAt: string;
  isRead: boolean;
}

const DEFAULT_SEED_EVENTS: PersistedEvent[] = [
  {
    id: 'seed-1',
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
    confidence: 0.94,
    eventDate: null,
  },
  {
    id: 'seed-2',
    day: 'Понеділок',
    pairNumber: 1,
    timeRange: '08:30 - 09:50',
    weekType: 'denominator',
    subject: 'Бази даних',
    lessonType: 'Лабораторна',
    room: 'ауд. 210',
    teacher: 'Коваль О. М.',
    category: 'Навчання',
    priority: 'medium',
    durationHours: 1.5,
    startHour: 8.5,
    confidence: 0.93,
    eventDate: null,
  },
  {
    id: 'seed-3',
    day: 'Вівторок',
    pairNumber: 1,
    timeRange: '08:30 - 09:50',
    weekType: 'both',
    subject: "Об'єктно-орієнтоване програмування",
    lessonType: 'Лекція',
    room: 'ауд. 412а',
    teacher: 'Петренко С. В.',
    category: 'Навчання',
    priority: 'medium',
    durationHours: 1.5,
    startHour: 8.5,
    confidence: 0.96,
    eventDate: null,
  },
  {
    id: 'seed-4',
    day: 'Четвер',
    pairNumber: 1,
    timeRange: '08:30 - 09:50',
    weekType: 'both',
    subject: 'Машинне навчання',
    lessonType: 'Лекція',
    room: 'ауд. 401',
    teacher: '',
    category: 'Навчання',
    priority: 'medium',
    durationHours: 1.5,
    startHour: 8.5,
    confidence: 0.95,
    eventDate: null,
  },
  {
    id: 'seed-5',
    day: "П'ятниця",
    pairNumber: 2,
    timeRange: '10:05 - 11:25',
    weekType: 'both',
    subject: 'Фізичне виховання',
    lessonType: 'Практика',
    room: 'Спортзал',
    teacher: '',
    category: 'Спорт',
    priority: 'low',
    durationHours: 1.5,
    startHour: 10.08,
    confidence: 0.96,
    eventDate: null,
  },
  {
    id: 'seed-6',
    day: 'Середа',
    pairNumber: 4,
    timeRange: '14:30',
    weekType: 'both',
    subject: 'Здача курсової з баз даних',
    lessonType: 'Дедлайн',
    room: 'Онлайн',
    teacher: '',
    category: 'Дедлайн',
    priority: 'high',
    durationHours: 2.0,
    startHour: 14.5,
    confidence: 0.95,
    eventDate: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  },
];

const DEFAULT_SEED_NOTES: PersistedNote[] = [
  {
    id: 'note-1',
    docType: 'note',
    title: 'Підготовка до лабораторної з баз даних',
    content: 'Повторити нормалізацію таблиць до 3НФ та індекси PostgreSQL перед захистом у ауд. 210.',
    day: 'Понеділок',
  },
  {
    id: 'note-2',
    docType: 'note',
    title: 'Колоквіум з вищої математики',
    content: 'Принести конспект із диференціальних рівнянь та приклади розв’язання інтегралів.',
    day: 'Вівторок',
  },
];

export class ScheduleDatabase {
  db: DatabaseSync;

  constructor(dbPath = path.resolve(process.cwd(), 'data/schedule.db')) {
    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.initSchema();
  }

  initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS schedule_events (
        id TEXT PRIMARY KEY,
        day TEXT NOT NULL,
        pair_number INTEGER NOT NULL,
        time_range TEXT NOT NULL,
        week_type TEXT NOT NULL,
        subject TEXT NOT NULL,
        lesson_type TEXT NOT NULL,
        room TEXT NOT NULL,
        teacher TEXT NOT NULL,
        category TEXT NOT NULL,
        priority TEXT NOT NULL,
        duration_hours REAL NOT NULL,
        start_hour REAL NOT NULL,
        confidence REAL NOT NULL,
        event_date TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS notes (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        day TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS notifications (
        id TEXT PRIMARY KEY,
        event_id TEXT NOT NULL,
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        kind TEXT NOT NULL,
        trigger_at TEXT NOT NULL,
        created_at TEXT NOT NULL,
        is_read INTEGER NOT NULL DEFAULT 0
      );
    `);
  }

  seedIfEmpty(): void {
    const countRow = this.db.prepare('SELECT COUNT(*) as total FROM schedule_events').get() as { total: number };
    if (countRow.total === 0) {
      this.bulkSaveEvents(DEFAULT_SEED_EVENTS);
    }
    const notesCount = this.db.prepare('SELECT COUNT(*) as total FROM notes').get() as { total: number };
    if (notesCount.total === 0) {
      for (const note of DEFAULT_SEED_NOTES) {
        this.saveNote(note);
      }
    }
  }

  listEvents(): PersistedEvent[] {
    const rows = this.db
      .prepare('SELECT * FROM schedule_events ORDER BY created_at ASC')
      .all() as Array<Record<string, unknown>>;

    return rows.map((row) => ({
      id: String(row.id),
      day: String(row.day),
      pairNumber: Number(row.pair_number),
      timeRange: String(row.time_range),
      weekType: String(row.week_type) as WeekType,
      subject: String(row.subject),
      lessonType: String(row.lesson_type),
      room: String(row.room),
      teacher: String(row.teacher),
      category: String(row.category) as EventCategory,
      priority: String(row.priority) as EventPriority,
      durationHours: Number(row.duration_hours),
      startHour: Number(row.start_hour),
      confidence: Number(row.confidence),
      eventDate: row.event_date ? String(row.event_date) : null,
      createdAt: String(row.created_at),
    }));
  }

  bulkSaveEvents(events: PersistedEvent[], replaceExisting = false): PersistedEvent[] {
    const now = new Date().toISOString();
    const insertStmt = this.db.prepare(`
      INSERT OR REPLACE INTO schedule_events (
        id, day, pair_number, time_range, week_type, subject, lesson_type,
        room, teacher, category, priority, duration_hours, start_hour,
        confidence, event_date, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    this.db.exec('BEGIN');
    try {
      if (replaceExisting) {
        this.db.exec('DELETE FROM schedule_events');
      }
      const saved: PersistedEvent[] = [];
      for (const item of events) {
        const eventId = item.id || `ev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const createdAt = item.createdAt || now;
        insertStmt.run(
          eventId,
          item.day,
          item.pairNumber,
          item.timeRange,
          item.weekType,
          item.subject,
          item.lessonType,
          item.room || '',
          item.teacher || '',
          item.category || 'Навчання',
          item.priority || 'medium',
          item.durationHours ?? 1.5,
          item.startHour ?? 8.5,
          item.confidence ?? 0.95,
          item.eventDate ?? null,
          createdAt,
        );
        saved.push({ ...item, id: eventId, createdAt });
      }
      this.db.exec('COMMIT');
      return saved;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  deleteEvent(id: string): boolean {
    const result = this.db.prepare('DELETE FROM schedule_events WHERE id = ?').run(id);
    this.db.prepare('DELETE FROM notifications WHERE event_id = ?').run(id);
    return Number(result.changes) > 0;
  }

  listNotes(): PersistedNote[] {
    const rows = this.db
      .prepare('SELECT * FROM notes ORDER BY created_at DESC')
      .all() as Array<Record<string, unknown>>;

    return rows.map((row) => ({
      id: String(row.id),
      docType: 'note' as const,
      title: String(row.title),
      content: String(row.content),
      day: row.day ? String(row.day) : undefined,
      createdAt: String(row.created_at),
    }));
  }

  saveNote(note: PersistedNote): PersistedNote {
    const id = note.id || `note-${Date.now()}`;
    const createdAt = note.createdAt || new Date().toISOString();
    this.db
      .prepare('INSERT OR REPLACE INTO notes (id, title, content, day, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(id, note.title, note.content, note.day ?? null, createdAt);
    return { ...note, id, docType: 'note', createdAt };
  }

  upsertNotification(notification: NotificationItem): void {
    this.db
      .prepare(`
        INSERT OR IGNORE INTO notifications (id, event_id, title, message, kind, trigger_at, created_at, is_read)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        notification.id,
        notification.eventId,
        notification.title,
        notification.message,
        notification.kind,
        notification.triggerAt,
        notification.createdAt,
        notification.isRead ? 1 : 0,
      );
  }

  listNotifications(): NotificationItem[] {
    const rows = this.db
      .prepare('SELECT * FROM notifications ORDER BY created_at DESC LIMIT 30')
      .all() as Array<Record<string, unknown>>;

    return rows.map((row) => ({
      id: String(row.id),
      eventId: String(row.event_id),
      title: String(row.title),
      message: String(row.message),
      kind: String(row.kind) as NotificationItem['kind'],
      triggerAt: String(row.trigger_at),
      createdAt: String(row.created_at),
      isRead: Number(row.is_read) === 1,
    }));
  }

  markAllNotificationsRead(): void {
    this.db.exec('UPDATE notifications SET is_read = 1');
  }
}
