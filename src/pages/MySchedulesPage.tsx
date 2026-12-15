import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronRightIcon,
  PlusIcon,
  SearchIcon,
} from '../components/common/Icons';
import { EmptyState, ErrorState, LoadingState } from '../components/common/StateViews';
import { SavedScheduleCard } from '../components/schedule/SavedScheduleCard';
import { useSavedSchedules } from '../context/SavedSchedulesContext';
import { scheduleService } from '../services/scheduleService';
import { ScheduleSummary } from '../types/schedule';
import {
  formatDayMonthSubtitle,
  getWeekParityForDate,
  pluralizeSavedSchedules,
} from '../utils/dateUtils';
import './MySchedulesPage.css';

const REFERENCE_TODAY = new Date(2026, 9, 12); // Понеділок, 12 жовтня

export const MySchedulesPage: React.FC = () => {
  const navigate = useNavigate();
  const { savedIds, removeSchedule } = useSavedSchedules();

  const [schedules, setSchedules] = useState<ScheduleSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isEditMode, setIsEditMode] = useState(false);

  const loadSaved = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await scheduleService.getSchedulesByIds(savedIds);
      setSchedules(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Сталася невідома помилка.');
    } finally {
      setLoading(false);
    }
  }, [savedIds]);

  useEffect(() => {
    loadSaved();
  }, [loadSaved]);

  const currentParity = getWeekParityForDate(REFERENCE_TODAY);

  return (
    <section className="my-schedules-page">
      <header className="my-topbar">
        <button
          type="button"
          className={`edit-pill-btn ${isEditMode ? 'edit-pill-btn--active' : ''}`}
          onClick={() => setIsEditMode((prev) => !prev)}
          disabled={savedIds.length === 0}
        >
          {isEditMode ? 'Готово' : 'Змінити'}
        </button>

        <button
          type="button"
          className="icon-circle-btn"
          aria-label="Пошук розкладу"
          onClick={() => navigate('/search')}
        >
          <SearchIcon size={18} />
        </button>
      </header>

      <h1 className="my-page-title">Мої розклади</h1>

      <div className="summary-banner">
        <div>
          <div className="summary-date">{formatDayMonthSubtitle(REFERENCE_TODAY)}</div>
          <div className="summary-count">{pluralizeSavedSchedules(schedules.length)}</div>
        </div>

        <div className="parity-pill">
          <span className="parity-dots" aria-hidden="true">
            <span
              className={`parity-dot ${
                currentParity === 'numerator' ? 'parity-dot--active' : ''
              }`}
            />
            <span
              className={`parity-dot ${
                currentParity === 'denominator' ? 'parity-dot--active' : ''
              }`}
            />
          </span>
          <span>{currentParity === 'numerator' ? 'Чисельник' : 'Знаменник'}</span>
        </div>
      </div>

      <h2 className="section-label">Збережені розклади</h2>

      {loading ? (
        <LoadingState message="Завантаження збережених розкладів..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadSaved} />
      ) : (
        <div className="saved-list-grid">
          {schedules.length === 0 ? (
            <EmptyState
              title="Немає збережених розкладів"
              description="Додайте групу, викладача або вибіркові через пошук."
            />
          ) : (
            schedules.map((item) => (
              <SavedScheduleCard
                key={item.id}
                schedule={item}
                isEditMode={isEditMode}
                onOpen={(id) => navigate(`/schedule/${id}`)}
                onRemove={(id) => {
                  removeSchedule(id);
                  if (schedules.length <= 1) {
                    setIsEditMode(false);
                  }
                }}
              />
            ))
          )}

          <button
            type="button"
            className="add-schedule-card"
            onClick={() => navigate('/search')}
          >
            <span className="add-schedule-icon">
              <PlusIcon size={20} />
            </span>
            <span className="add-schedule-body">
              <div className="add-schedule-title">Додати ще один розклад</div>
              <div className="add-schedule-sub">
                Група · викладач · вибіркові · екзамени
              </div>
            </span>
            <span className="saved-card-chevron">
              <ChevronRightIcon size={18} />
            </span>
          </button>
        </div>
      )}
    </section>
  );
};