import React from 'react';
import './StateViews.css';

export const LoadingState: React.FC<{ message?: string }> = ({
  message = 'Завантаження розкладу...',
}) => (
  <div className="state-card" role="status" aria-live="polite">
    <div className="state-spinner" />
    <p className="state-desc">{message}</p>
  </div>
);

export const ErrorState: React.FC<{
  message: string;
  onRetry?: () => void;
}> = ({ message, onRetry }) => (
  <div className="state-card" role="alert">
    <p className="state-title">Не вдалося завантажити дані</p>
    <p className="state-desc">{message}</p>
    {onRetry && (
      <button type="button" className="state-retry-btn" onClick={onRetry}>
        Спробувати ще раз
      </button>
    )}
  </div>
);

export const EmptyState: React.FC<{
  title: string;
  description?: string;
}> = ({ title, description }) => (
  <div className="state-card">
    <p className="state-title">{title}</p>
    {description && <p className="state-desc">{description}</p>}
  </div>
);