import React from 'react';
import { useSavedSchedules } from '../context/SavedSchedulesContext';
import './SecondaryPages.css';

export const SettingsPage: React.FC = () => {
  const { savedIds, resetDefaults } = useSavedSchedules();
  const apiUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined) || 'Не задано (Mock-режим)';

  return (
    <section>
      <h1 className="secondary-title">Налаштування</h1>
      <div className="secondary-grid">
        <article className="info-card">
          <h2 className="info-card-title">Збережені розклади</h2>
          <p className="info-card-desc">
            Зараз збережено розкладів: {savedIds.length}. Дані зберігаються локально у браузері.
          </p>
          <button
            type="button"
            className="settings-action-btn"
            onClick={resetDefaults}
          >
            Скинути до початкових
          </button>
        </article>

        <article className="info-card">
          <h2 className="info-card-title">Підключення до Backend</h2>
          <p className="info-card-desc">
            VITE_API_BASE_URL: <strong>{apiUrl}</strong>
          </p>
        </article>
      </div>
    </section>
  );
};