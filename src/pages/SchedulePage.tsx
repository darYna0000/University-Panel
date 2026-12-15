import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  CheckCircleIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  MoreDotsIcon,
  StarIcon,
} from '../components/common/Icons';
import { EmptyState, ErrorState, LoadingState } from '../components/common/StateViews';
import { ScheduleFilters } from '../components/filters/ScheduleFilters';
import { WeekDayStrip } from '../components/filters/WeekDayStrip';
import { LessonCard } from '../components/schedule/LessonCard';
import { useSavedSchedules } from '../context/SavedSchedulesContext';
import { scheduleService } from '../services/scheduleService';
import {
  DayOfWeekIndex,
  LessonItem,
  ScheduleDetails,
  SubgroupFilter,
  WeekFilter,
  WeekParity,
} from '../types/schedule';
import {
  formatFullDateHeader,
  formatIsoDate,
  formatMonthYear,
  getDayOfWeekIndex,
  getMondayOfWeek,
  getWeekDays,
  getWeekParityForDate,
  pluralizePairs,
} from '../utils/dateUtils';
import './SchedulePage.css';

const REFERENCE_TODAY_ISO = '2026-10-12';

interface DisplayLessonSlot {
  primary: LessonItem;
  alternate?: LessonItem;
}

function filterLessonsBySubgroup(
  lessons: LessonItem[],
  subgroup: SubgroupFilter
): LessonItem[] {
  if (subgroup === 'all') return lessons;
  return lessons.filter((item) => item.subgroup === 0 || item.subgroup === subgroup);
}

function buildDaySlots(
  lessons: LessonItem[],
  dayIndex: DayOfWeekIndex,
  subgroup: SubgroupFilter,
  weekFilter: WeekFilter,
  currentWeekParity: WeekParity
): DisplayLessonSlot[] {
  const dayLessons = filterLessonsBySubgroup(
    lessons.filter((l) => l.dayOfWeek === dayIndex),
    subgroup
  ).sort((a, b) => a.pairNumber - b.pairNumber);

  if (weekFilter !== 'both') {
    return dayLessons
      .filter((l) => l.weekParity === 'both' || l.weekParity === weekFilter)
      .map((primary) => ({ primary }));
  }

  // Групуємо за парою та підгрупою, щоб показати альтернативу (чисельник/знаменник)
  const slotsMap = new Map<string, LessonItem[]>();
  for (const item of dayLessons) {
    const key = `${item.pairNumber}-${item.subgroup}`;
    const list = slotsMap.get(key) ?? [];
    list.push(item);
    slotsMap.set(key, list);
  }

  const result: DisplayLessonSlot[] = [];
  for (const group of slotsMap.values()) {
    if (group.length === 1) {
      result.push({ primary: group[0] });
    } else {
      const preferred =
        group.find((l) => l.weekParity === currentWeekParity) ?? group[0];
      const alternate = group.find((l) => l.id !== preferred.id);
      result.push({ primary: preferred, alternate });
    }
  }

  return result;
}

export const SchedulePage: React.FC = () => {
  const { scheduleId } = useParams<{ scheduleId: string }>();
  const navigate = useNavigate();
  const { isSaved, toggleSchedule } = useSavedSchedules();

  const [schedule, setSchedule] = useState<ScheduleDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date(2026, 9, 12));
  const [subgroup, setSubgroup] = useState<SubgroupFilter>('all');
  const [weekFilter, setWeekFilter] = useState<WeekFilter>('both');
  const [menuOpen, setMenuOpen] = useState(false);

  const loadSchedule = useCallback(async () => {
    if (!scheduleId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await scheduleService.getScheduleById(scheduleId);
      setSchedule(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Помилка завантаження розкладу.');
    } finally {
      setLoading(false);
    }
  }, [scheduleId]);

  useEffect(() => {
    loadSchedule();
  }, [loadSchedule]);

  const weekDays = useMemo(() => getWeekDays(selectedDate), [selectedDate]);
  const selectedDayIndex = getDayOfWeekIndex(selectedDate);
  const activeWeekParity = getWeekParityForDate(selectedDate);

  const countsByDay = useMemo(() => {
    const counts: Record<DayOfWeekIndex, number> = {
      1: 0,
      2: 0,
      3: 0,
      4: 0,
      5: 0,
      6: 0,
    };
    if (!schedule) return counts;

    for (const day of [1, 2, 3, 4, 5] as DayOfWeekIndex[]) {
      counts[day] = buildDaySlots(
        schedule.lessons,
        day,
        subgroup,
        weekFilter,
        activeWeekParity
      ).length;
    }
    return counts;
  }, [schedule, subgroup, weekFilter, activeWeekParity]);

  const daySlots = useMemo(() => {
    if (!schedule) return [];
    return buildDaySlots(
      schedule.lessons,
      selectedDayIndex,
      subgroup,
      weekFilter,
      activeWeekParity
    );
  }, [schedule, selectedDayIndex, subgroup, weekFilter, activeWeekParity]);

  const shiftWeek = (deltaWeeks: number) => {
    const next = new Date(selectedDate);
    next.setDate(next.getDate() + deltaWeeks * 7);
    setSelectedDate(next);
  };

  const handleSelectDay = (dayIndex: DayOfWeekIndex) => {
    const monday = getMondayOfWeek(selectedDate);
    const next = new Date(monday);
    next.setDate(monday.getDate() + (dayIndex - 1));
    setSelectedDate(next);
  };

  const saved = scheduleId ? isSaved(scheduleId) : false;

  return (
    <section className="schedule-page">
      <header className="schedule-header">
        <button
          type="button"
          className="icon-circle-btn"
          aria-label="Назад"
          onClick={() => navigate(-1)}
        >
          <ChevronLeftIcon size={20} />
        </button>

        <div className="schedule-header-center">
          <div className="schedule-group-name">{schedule?.title ?? 'Завантаження...'}</div>
          <h1 className="schedule-main-title">
            {schedule?.subtitle ?? 'Розклад занять'}
          </h1>
        </div>

        <div className="schedule-header-actions">
          <button
            type="button"
            className="icon-circle-btn"
            aria-label="Додаткова інформація"
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            <MoreDotsIcon size={18} />
          </button>

          {scheduleId && (
            <button
              type="button"
              className={`icon-circle-btn ${saved ? 'icon-circle-btn--active' : ''}`}
              aria-label={saved ? 'Видалити зі збережених' : 'Зберегти розклад'}
              onClick={() => toggleSchedule(scheduleId)}
            >
              <StarIcon size={18} filled={saved} />
            </button>
          )}

          {menuOpen && schedule && (
            <div className="schedule-more-menu">
              <div className="schedule-more-info">
                <strong>{schedule.universityName}</strong>
                <div>
                  {schedule.metaBadge} · {schedule.semester}-й семестр
                </div>
              </div>
              <button
                type="button"
                className="schedule-more-action"
                onClick={() => {
                  setMenuOpen(false);
                  navigate('/search');
                }}
              >
                Знайти інший розклад
              </button>
            </div>
          )}
        </div>
      </header>

      {loading ? (
        <LoadingState message="Завантаження пар..." />
      ) : error || !schedule ? (
        <ErrorState
          message={error ?? 'Розклад не знайдено.'}
          onRetry={loadSchedule}
        />
      ) : (
        <div className="schedule-layout">
          <div className="schedule-controls-panel">
            <div className="month-parity-bar">
              <div className="month-parity-text">
                {formatMonthYear(selectedDate)}{' '}
                <span className="month-parity-sub">
                  · {activeWeekParity === 'numerator' ? 'чисельник' : 'знаменник'}
                </span>
              </div>

              <div className="date-controls">
                <button
                  type="button"
                  className="date-nav-btn"
                  aria-label="Попередній тиждень"
                  onClick={() => shiftWeek(-1)}
                >
                  <ChevronLeftIcon size={16} />
                </button>
                <input
                  type="date"
                  aria-label="Вибір дати"
                  className="date-picker-input"
                  value={formatIsoDate(selectedDate)}
                  onChange={(e) => {
                    if (e.target.value) {
                      const [y, m, d] = e.target.value.split('-').map(Number);
                      setSelectedDate(new Date(y, m - 1, d));
                    }
                  }}
                />
                <button
                  type="button"
                  className="date-nav-btn"
                  aria-label="Наступний тиждень"
                  onClick={() => shiftWeek(1)}
                >
                  <ChevronRightIcon size={16} />
                </button>
              </div>
            </div>

            <WeekDayStrip
              days={weekDays}
              selectedDay={selectedDayIndex}
              countsByDay={countsByDay}
              onSelectDay={handleSelectDay}
            />

            <ScheduleFilters
              subgroup={subgroup}
              weekFilter={weekFilter}
              onSubgroupChange={setSubgroup}
              onWeekFilterChange={setWeekFilter}
            />
          </div>

          <div className="schedule-lessons-panel">
            <div className="day-summary-header">
              <h2 className="day-summary-title">
                {formatFullDateHeader(selectedDate, REFERENCE_TODAY_ISO)}
              </h2>
              <span className="day-summary-count">{pluralizePairs(daySlots.length)}</span>
            </div>

            {daySlots.length === 0 ? (
              <EmptyState
                title="На цей день пар немає"
                description="Спробуйте змінити фільтр тижня або підгрупи."
              />
            ) : (
              <>
                <div className="lessons-stack">
                  {daySlots.map((slot) => (
                    <LessonCard
                      key={slot.primary.id}
                      lesson={slot.primary}
                      alternateLesson={slot.alternate}
                    />
                  ))}
                </div>

                <div className="schedule-footer-note">
                  <CheckCircleIcon size={18} />
                  <span>На сьогодні все · гарного навчального дня</span>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
};