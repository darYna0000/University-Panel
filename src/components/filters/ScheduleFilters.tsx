import React from 'react';
import { SubgroupFilter, WeekFilter } from '../../types/schedule';
import { CalendarGridIcon, ChevronDownIcon, UsersIcon } from '../common/Icons';
import './ScheduleFilters.css';

interface ScheduleFiltersProps {
  subgroup: SubgroupFilter;
  weekFilter: WeekFilter;
  onSubgroupChange: (value: SubgroupFilter) => void;
  onWeekFilterChange: (value: WeekFilter) => void;
}

export const ScheduleFilters: React.FC<ScheduleFiltersProps> = ({
  subgroup,
  weekFilter,
  onSubgroupChange,
  onWeekFilterChange,
}) => {
  return (
    <div className="filters-row">
      <div className="filter-select-wrap">
        <span className="filter-pill-icon">
          <UsersIcon size={15} />
        </span>
        <select
          aria-label="Фільтр підгрупи"
          className="filter-select"
          value={String(subgroup)}
          onChange={(e) => {
            const val = e.target.value;
            onSubgroupChange(val === 'all' ? 'all' : (Number(val) as 1 | 2));
          }}
        >
          <option value="all">Всі підгрупи</option>
          <option value="1">1 підгрупа</option>
          <option value="2">2 підгрупа</option>
        </select>
        <span className="filter-pill-chevron">
          <ChevronDownIcon size={14} />
        </span>
      </div>

      <div className="week-segmented" role="group" aria-label="Вибір тижня">
        <button
          type="button"
          className={`week-seg-btn ${weekFilter === 'both' ? 'week-seg-btn--active' : ''}`}
          onClick={() => onWeekFilterChange('both')}
        >
          <CalendarGridIcon size={14} />
          <span>Обидва тижні</span>
        </button>
        <button
          type="button"
          className={`week-seg-btn ${
            weekFilter === 'numerator' ? 'week-seg-btn--active' : ''
          }`}
          onClick={() => onWeekFilterChange('numerator')}
        >
          <span>Чисельник</span>
        </button>
        <button
          type="button"
          className={`week-seg-btn ${
            weekFilter === 'denominator' ? 'week-seg-btn--active' : ''
          }`}
          onClick={() => onWeekFilterChange('denominator')}
        >
          <span>Знаменник</span>
        </button>
      </div>
    </div>
  );
};