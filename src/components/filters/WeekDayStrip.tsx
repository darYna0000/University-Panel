import React from 'react';
import { DayOfWeekIndex } from '../../types/schedule';
import { WeekDayInfo } from '../../utils/dateUtils';
import './WeekDayStrip.css';

interface WeekDayStripProps {
  days: WeekDayInfo[];
  selectedDay: DayOfWeekIndex;
  countsByDay: Record<DayOfWeekIndex, number>;
  onSelectDay: (day: DayOfWeekIndex) => void;
}

export const WeekDayStrip: React.FC<WeekDayStripProps> = ({
  days,
  selectedDay,
  countsByDay,
  onSelectDay,
}) => {
  return (
    <div className="weekday-strip" role="tablist" aria-label="Дні тижня">
      {days.map((day) => {
        const isActive = day.dayIndex === selectedDay;
        const count = countsByDay[day.dayIndex] ?? 0;

        return (
          <button
            key={day.dayIndex}
            type="button"
            role="tab"
            aria-selected={isActive}
            className={`weekday-btn ${isActive ? 'weekday-btn--active' : ''}`}
            onClick={() => onSelectDay(day.dayIndex)}
          >
            <span className="weekday-name">{day.shortLabel}</span>
            <span className="weekday-num">{day.dateNumber}</span>
            <span className="weekday-count">{count}</span>
          </button>
        );
      })}
    </div>
  );
};