import { DayOfWeekIndex, WeekParity } from '../types/schedule';

const UK_MONTHS = [
  'Січень',
  'Лютий',
  'Березень',
  'Квітень',
  'Травень',
  'Червень',
  'Липень',
  'Серпень',
  'Вересень',
  'Жовтень',
  'Листопад',
  'Грудень',
];

const UK_MONTHS_GENITIVE = [
  'січня',
  'лютого',
  'березня',
  'квітня',
  'травня',
  'червня',
  'липня',
  'серпня',
  'вересня',
  'жовтня',
  'листопада',
  'грудня',
];

const UK_WEEKDAYS_FULL = [
  'Неділя',
  'Понеділок',
  'Вівторок',
  'Середа',
  'Четвер',
  'Пʼятниця',
  'Субота',
];

const UK_WEEKDAYS_SHORT: Record<DayOfWeekIndex, string> = {
  1: 'ПН',
  2: 'ВТ',
  3: 'СР',
  4: 'ЧТ',
  5: 'ПТ',
  6: 'СБ',
};

export interface WeekDayInfo {
  dayIndex: DayOfWeekIndex;
  shortLabel: string;
  dateNumber: number;
  isoDate: string;
}

/**
 * Отримує початок навчального тижня (понеділок) для переданої дати.
 */
export function getMondayOfWeek(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  const day = copy.getDay(); // 0 (Нд) ... 6 (Сб)
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  return copy;
}

export function formatIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Генерує список днів тижня (ПН-ПТ) для навігаційної смуги.
 */
export function getWeekDays(referenceDate: Date): WeekDayInfo[] {
  const monday = getMondayOfWeek(referenceDate);
  const days: DayOfWeekIndex[] = [1, 2, 3, 4, 5];

  return days.map((dayIndex, idx) => {
    const current = new Date(monday);
    current.setDate(monday.getDate() + idx);
    return {
      dayIndex,
      shortLabel: UK_WEEKDAYS_SHORT[dayIndex],
      dateNumber: current.getDate(),
      isoDate: formatIsoDate(current),
    };
  });
}

/**
 * Визначає чисельник або знаменник відносно стартового понеділка семестру (12 жовтня 2026 = чисельник).
 */
export function getWeekParityForDate(date: Date): WeekParity {
  const baseMonday = getMondayOfWeek(new Date(2026, 9, 12)); // 12 жовтня 2026
  const currentMonday = getMondayOfWeek(date);
  const diffWeeks = Math.round(
    (currentMonday.getTime() - baseMonday.getTime()) / (7 * 24 * 60 * 60 * 1000)
  );
  return Math.abs(diffWeeks) % 2 === 0 ? 'numerator' : 'denominator';
}

export function formatMonthYear(date: Date): string {
  return `${UK_MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatFullDateHeader(date: Date, referenceTodayIso: string): string {
  const iso = formatIsoDate(date);
  if (iso === referenceTodayIso) {
    return `Сьогодні, ${date.getDate()}`;
  }
  return `${UK_WEEKDAYS_FULL[date.getDay()]}, ${date.getDate()}`;
}

export function formatDayMonthSubtitle(date: Date): string {
  return `${UK_WEEKDAYS_FULL[date.getDay()]}, ${date.getDate()} ${
    UK_MONTHS_GENITIVE[date.getMonth()]
  }`;
}

export function pluralizePairs(count: number): string {
  if (count === 0) return 'Немає пар';
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} пара`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} пари`;
  }
  return `${count} пар`;
}

export function pluralizeSavedSchedules(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} збережений розклад`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} збережені розклади`;
  }
  return `${count} збережених розкладів`;
}

export function getDayOfWeekIndex(date: Date): DayOfWeekIndex {
  const jsDay = date.getDay();
  if (jsDay === 0 || jsDay === 6) return 1;
  return jsDay as DayOfWeekIndex;
}