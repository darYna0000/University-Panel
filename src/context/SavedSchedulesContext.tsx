import React, { createContext, useContext, useEffect, useState } from 'react';
import { DEFAULT_SAVED_SCHEDULE_IDS } from '../data/mockData';

const STORAGE_KEY = 'uni_schedule_saved_ids_v1';

interface SavedSchedulesContextValue {
  savedIds: string[];
  isSaved: (id: string) => boolean;
  saveSchedule: (id: string) => void;
  removeSchedule: (id: string) => void;
  toggleSchedule: (id: string) => void;
  resetDefaults: () => void;
}

const SavedSchedulesContext = createContext<SavedSchedulesContextValue | null>(null);

export const SavedSchedulesProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [savedIds, setSavedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return DEFAULT_SAVED_SCHEDULE_IDS;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : DEFAULT_SAVED_SCHEDULE_IDS;
    } catch {
      return DEFAULT_SAVED_SCHEDULE_IDS;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedIds));
    } catch {
      // Ігноруємо помилку квоти сховища
    }
  }, [savedIds]);

  const isSaved = (id: string) => savedIds.includes(id);

  const saveSchedule = (id: string) => {
    setSavedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const removeSchedule = (id: string) => {
    setSavedIds((prev) => prev.filter((item) => item !== id));
  };

  const toggleSchedule = (id: string) => {
    setSavedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const resetDefaults = () => {
    setSavedIds(DEFAULT_SAVED_SCHEDULE_IDS);
  };

  return (
    <SavedSchedulesContext.Provider
      value={{
        savedIds,
        isSaved,
        saveSchedule,
        removeSchedule,
        toggleSchedule,
        resetDefaults,
      }}
    >
      {children}
    </SavedSchedulesContext.Provider>
  );
};

export function useSavedSchedules(): SavedSchedulesContextValue {
  const ctx = useContext(SavedSchedulesContext);
  if (!ctx) {
    throw new Error('useSavedSchedules має викликатися всередині SavedSchedulesProvider');
  }
  return ctx;
}