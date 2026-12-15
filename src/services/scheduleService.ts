import {
  ScheduleDetails,
  ScheduleSummary,
  SearchSchedulesParams,
  University,
} from '../types/schedule';
import { mockScheduleService } from './mockScheduleService';
// Для переходу на ASP.NET Core достатньо імпортувати httpGet з './httpClient'
// і замінити реалізацію методів у цьому сервісі без змін у компонентах.

export interface IScheduleService {
  getUniversities(): Promise<University[]>;
  getScheduleById(scheduleId: string): Promise<ScheduleDetails>;
  getSchedulesByIds(ids: string[]): Promise<ScheduleSummary[]>;
  searchSchedules(params: SearchSchedulesParams): Promise<ScheduleSummary[]>;
}

export const scheduleService: IScheduleService = {
  getUniversities: () => mockScheduleService.getUniversities(),
  getScheduleById: (scheduleId) => mockScheduleService.getScheduleById(scheduleId),
  getSchedulesByIds: (ids) => mockScheduleService.getSchedulesByIds(ids),
  searchSchedules: (params) => mockScheduleService.searchSchedules(params),
};