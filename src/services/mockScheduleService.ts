import { MOCK_SCHEDULES, MOCK_UNIVERSITIES } from '../data/mockData';
import {
  ScheduleDetails,
  ScheduleSummary,
  SearchSchedulesParams,
  University,
} from '../types/schedule';

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export const mockScheduleService = {
  async getUniversities(): Promise<University[]> {
    await delay(120);
    return MOCK_UNIVERSITIES;
  },

  async getScheduleById(scheduleId: string): Promise<ScheduleDetails> {
    await delay(220);
    const found = MOCK_SCHEDULES.find((item) => item.id === scheduleId);
    if (!found) {
      throw new Error('Розклад не знайдено.');
    }
    return found;
  },

  async getSchedulesByIds(ids: string[]): Promise<ScheduleSummary[]> {
    await delay(180);
    return ids
      .map((id) => MOCK_SCHEDULES.find((item) => item.id === id))
      .filter((item): item is ScheduleDetails => Boolean(item))
      .map(({ lessons: _lessons, ...summary }) => summary);
  },

  async searchSchedules(params: SearchSchedulesParams): Promise<ScheduleSummary[]> {
    await delay(260);
    const normalizedQuery = params.query.trim().toLowerCase();

    return MOCK_SCHEDULES.filter((item) => {
      const matchesUniversity = item.universityId === params.universityId;
      const matchesType = item.type === params.type;
      const matchesSemester = item.semester === params.semester;

      if (!matchesUniversity || !matchesType || !matchesSemester) {
        return false;
      }

      if (!normalizedQuery) {
        return true;
      }

      const inTitle = item.title.toLowerCase().includes(normalizedQuery);
      const inMeta = item.metaBadge.toLowerCase().includes(normalizedQuery);
      const inLessons = item.lessons.some(
        (lesson) =>
          lesson.subject.toLowerCase().includes(normalizedQuery) ||
          lesson.teacher.toLowerCase().includes(normalizedQuery)
      );

      return inTitle || inMeta || inLessons;
    }).map(({ lessons: _lessons, ...summary }) => summary);
  },
};