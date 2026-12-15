import React from 'react';
import { ScheduleSummary } from '../../types/schedule';
import { StarIcon } from '../common/Icons';
import './SearchResultCard.css';

interface SearchResultCardProps {
  schedule: ScheduleSummary;
  isSaved: boolean;
  onOpen: (id: string) => void;
  onToggleSave: (id: string) => void;
}

export const SearchResultCard: React.FC<SearchResultCardProps> = ({
  schedule,
  isSaved,
  onOpen,
  onToggleSave,
}) => {
  return (
    <div className="search-result-card">
      <button
        type="button"
        className="search-result-main"
        onClick={() => onOpen(schedule.id)}
      >
        <div className="search-result-top">
          <span className="search-result-title">{schedule.title}</span>
          <span className="search-result-uni">{schedule.universityShortName}</span>
          <span className="search-result-meta">{schedule.metaBadge}</span>
        </div>
        <div className="search-result-sub">
          {schedule.subtitle} · {schedule.semester}-й семестр
        </div>
      </button>

      <button
        type="button"
        className={`search-result-save-btn ${
          isSaved ? 'search-result-save-btn--saved' : ''
        }`}
        onClick={() => onToggleSave(schedule.id)}
      >
        <StarIcon size={14} filled={isSaved} />
        <span>{isSaved ? 'Збережено' : 'Зберегти'}</span>
      </button>
    </div>
  );
};