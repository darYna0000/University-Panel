import type { PersistedEvent } from './db.ts';

const DAY_TO_JS_INDEX: Record<string, number> = {
  Неділя: 0,
  Понеділок: 1,
  Вівторок: 2,
  Середа: 3,
  Четвер: 4,
  "П'ятниця": 5,
  Субота: 6,
};

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function formatIcsDateTimeLocal(dateObj: Date, hours: number, minutes: number): string {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  return `${y}${m}${d}T${hh}${mm}00`;
}

function formatUtcStamp(dateObj: Date): string {
  return dateObj.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function parseTimeRange(timeRange: string, fallbackStartHour: number, durationHours: number): {
  startH: number;
  startM: number;
  endH: number;
  endM: number;
} {
  const rangeMatch = timeRange.match(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/);
  if (rangeMatch) {
    return {
      startH: Number(rangeMatch[1]),
      startM: Number(rangeMatch[2]),
      endH: Number(rangeMatch[3]),
      endM: Number(rangeMatch[4]),
    };
  }

  const singleMatch = timeRange.match(/(\d{1,2}):(\d{2})/);
  const startH = singleMatch ? Number(singleMatch[1]) : Math.floor(fallbackStartHour);
  const startM = singleMatch ? Number(singleMatch[2]) : Math.round((fallbackStartHour % 1) * 60);
  const totalEndMinutes = startH * 60 + startM + Math.round(durationHours * 60);

  return {
    startH,
    startM,
    endH: Math.floor(totalEndMinutes / 60) % 24,
    endM: totalEndMinutes % 60,
  };
}

function nextOccurrenceDate(dayName: string, eventDate: string | null | undefined, anchorDate: Date): Date {
  if (eventDate) {
    const parsed = new Date(`${eventDate}T12:00:00`);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }
  const targetDay = DAY_TO_JS_INDEX[dayName] ?? 1;
  const result = new Date(anchorDate);
  const diff = (targetDay - result.getDay() + 7) % 7;
  result.setDate(result.getDate() + diff);
  return result;
}

export function generateIcsCalendar(events: PersistedEvent[], anchorDate = new Date()): string {
  const stamp = formatUtcStamp(anchorDate);
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//University Schedule//ML Calendar//UK',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Університетський розклад',
  ];

  for (const event of events) {
    const startDate = nextOccurrenceDate(event.day, event.eventDate, anchorDate);
    if (event.weekType === 'denominator') {
      startDate.setDate(startDate.getDate() + 7);
    }

    const { startH, startM, endH, endM } = parseTimeRange(event.timeRange, event.startHour, event.durationHours);
    const dtStart = formatIcsDateTimeLocal(startDate, startH, startM);
    const dtEnd = formatIcsDateTimeLocal(startDate, endH, endM);

    const summary = `${event.subject} (${event.lessonType})`;
    const descriptionParts = [
      `Категорія: ${event.category}`,
      `Формат: ${event.lessonType}`,
      event.teacher ? `Викладач: ${event.teacher}` : '',
      event.weekType === 'numerator'
        ? 'Тиждень: Чисельник'
        : event.weekType === 'denominator'
          ? 'Тиждень: Знаменник'
          : 'Тиждень: Щотижня',
    ].filter(Boolean);

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${escapeIcsText(event.id)}@university-schedule.local`);
    lines.push(`DTSTAMP:${stamp}`);
    lines.push(`DTSTART:${dtStart}`);
    lines.push(`DTEND:${dtEnd}`);

    if (!event.eventDate) {
      const rrule = event.weekType === 'both' ? 'RRULE:FREQ=WEEKLY;COUNT=16' : 'RRULE:FREQ=WEEKLY;INTERVAL=2;COUNT=8';
      lines.push(rrule);
    }

    lines.push(`SUMMARY:${escapeIcsText(summary)}`);
    if (event.room) {
      lines.push(`LOCATION:${escapeIcsText(event.room)}`);
    }
    lines.push(`DESCRIPTION:${escapeIcsText(descriptionParts.join('\n'))}`);
    lines.push('BEGIN:VALARM');
    lines.push('TRIGGER:-PT15M');
    lines.push('ACTION:DISPLAY');
    lines.push(`DESCRIPTION:${escapeIcsText(`Нагадування: ${summary}`)}`);
    lines.push('END:VALARM');
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}
