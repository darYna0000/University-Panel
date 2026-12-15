import React from 'react';
import { ScheduleSummary } from '../../types/schedule';
import { CalendarGridIcon, ChevronRightIcon, TrashIcon } from '../common/Icons';
import './SavedScheduleCard.css';

interface SavedScheduleCardProps {
  schedule: ScheduleSummary;
  isEditMode: boolean;
  onOpen: (id: string) => void;
  onRemove: (id: string) => void;
}

export const SavedScheduleCard: React.FC<SavedScheduleCardProps> = ({
  schedule,
  isEditMode,
  onOpen,
  onRemove,
}) => {
  return (
    <div
      className="saved-card"
      role="button"
      tabIndex={0}
      onClick={() => !isEditMode && onOpen(schedule.id)}
      onKeyDown={(e) => {
        if (!isEditMode && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onOpen(schedule.id);
        }
      }}
    >
      <div className="saved-card-icon">
        <CalendarGridIcon size={20} />
      </div>

      <div className="saved-card-body">
        <div className="saved-card-top">
          <span className="saved-card-title">{schedule.title}</span>
          <span className="saved-badge-uni">{schedule.universityShortName}</span>
          <span className="saved-badge-meta">{schedule.metaBadge}</span>
        </div>
        <div className="saved-card-subtitle">{schedule.subtitle}</div>
      </div>

      {isEditMode ? (
        <button
          type="button"
          className="saved-card-delete"
          aria-label={`Видалити розклад ${schedule.title}`}
          onClick={(e) => {
            e.stopPropagation();
            onRemove(schedule.id);
          }}
        >
          <TrashIcon size={16} />
        </button>
      ) : (
        <span className="saved-card-chevron">
          <ChevronRightIcon size={18} />
        </span>
      )}
    </div>
  );
};