import type { NotificationItem, PersistedEvent, ScheduleDatabase } from './db.ts';

const UKR_WEEKDAYS = [
  'Неділя',
  'Понеділок',
  'Вівторок',
  'Середа',
  'Четвер',
  "П'ятниця",
  'Субота',
];

export function evaluateUpcomingReminders(events: PersistedEvent[], now = new Date()): NotificationItem[] {
  const todayName = UKR_WEEKDAYS[now.getDay()];
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowName = UKR_WEEKDAYS[tomorrow.getDay()];

  const currentHour = now.getHours() + now.getMinutes() / 60;
  const createdAt = now.toISOString();
  const dateStamp = createdAt.slice(0, 10);
  const alerts: NotificationItem[] = [];

  for (const event of events) {
    if (event.category === 'Дедлайн') {
      let isSoon = event.day === todayName || event.day === tomorrowName;
      if (event.eventDate) {
        const diffMs = new Date(`${event.eventDate}T23:59:59`).getTime() - now.getTime();
        const diffHours = diffMs / (1000 * 60 * 60);
        isSoon = diffHours >= -2 && diffHours <= 48;
      }
      if (isSoon) {
        alerts.push({
          id: `deadline-${event.id}-${dateStamp}`,
          eventId: event.id,
          title: `Наближається дедлайн: ${event.subject}`,
          message: `${event.day}${event.timeRange ? ` о ${event.timeRange}` : ''} · Пріоритет: ${event.priority === 'high' ? 'високий' : 'середній'}`,
          kind: 'deadline_soon',
          triggerAt: event.eventDate || event.day,
          createdAt,
          isRead: false,
        });
      }
      continue;
    }

    if (event.day === todayName) {
      const minutesUntil = Math.round((event.startHour - currentHour) * 60);
      if (minutesUntil >= -15 && minutesUntil <= 90) {
        const timingText = minutesUntil <= 0 ? 'Заняття вже розпочалося' : `Початок через ${minutesUntil} хв`;
        alerts.push({
          id: `class-${event.id}-${dateStamp}`,
          eventId: event.id,
          title: `Скоро пара: ${event.subject}`,
          message: `${timingText} (${event.timeRange})${event.room ? ` · ${event.room}` : ''}`,
          kind: 'class_soon',
          triggerAt: event.timeRange,
          createdAt,
          isRead: false,
        });
      }
    }
  }

  return alerts;
}

export class ReminderScheduler {
  database: ScheduleDatabase;
  intervalMs: number;
  timer: ReturnType<typeof setInterval> | null;

  constructor(database: ScheduleDatabase, intervalMs = 60_000) {
    this.database = database;
    this.intervalMs = intervalMs;
    this.timer = null;
  }

  runOnce(now = new Date()): NotificationItem[] {
    const events = this.database.listEvents();
    const generated = evaluateUpcomingReminders(events, now);
    for (const item of generated) {
      this.database.upsertNotification(item);
    }
    return this.database.listNotifications();
  }

  start(): void {
    this.runOnce();
    if (this.timer !== null) return;
    this.timer = setInterval(() => {
      this.runOnce();
    }, this.intervalMs);
  }

  stop(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}
