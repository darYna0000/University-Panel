export type ScheduleType = 'students' | 'electives' | 'exams' | 'teachers';

export type LessonType = 'lecture' | 'practice' | 'lab' | 'exam';

export type WeekParity = 'numerator' | 'denominator';

export type WeekFilter = 'both' | WeekParity;

export type SubgroupFilter = 'all' | 1 | 2;

export type SemesterNumber = 1 | 2;

export type DayOfWeekIndex = 1 | 2 | 3 | 4 | 5 | 6; // 1 = ПН ... 6 = СБ

export interface StudyMaterialLink {
  id: string;
  label: string; // Наприклад: "ВНС"
  url: string;
}

export interface LessonItem {
  id: string;
  dayOfWeek: DayOfWeekIndex;
  pairNumber: number;
  startTime: string; // "11:40"
  endTime: string; // "13:00"
  lessonType: LessonType;
  subject: string;
  teacher: string;
  building: string; // "II н.к."
  room: string; // "209"
  weekParity: WeekParity | 'both';
  subgroup: 0 | 1 | 2; // 0 = всі підгрупи
  materials: StudyMaterialLink[];
}

export interface ScheduleSummary {
  id: string;
  type: ScheduleType;
  title: string; // Наприклад: "БД-302" або "Крамарчук А.П."
  universityId: string;
  universityShortName: string; // "НУЛП"
  universityName: string;
  metaBadge: string; // Наприклад: "БД · 3 курс" або "Кафедра БК"
  subtitle: string; // Наприклад: "Розклад занять"
  semester: SemesterNumber;
}

export interface ScheduleDetails extends ScheduleSummary {
  lessons: LessonItem[];
}

export interface University {
  id: string;
  shortName: string;
  name: string;
  city: string;
}

export interface SearchSchedulesParams {
  universityId: string;
  type: ScheduleType;
  query: string;
  semester: SemesterNumber;
}