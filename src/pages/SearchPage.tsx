import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookIcon,
  CalendarGridIcon,
  ChevronLeftIcon,
  ChevronUpDownIcon,
  GraduationCapIcon,
  SearchIcon,
  UserIcon,
} from '../components/common/Icons';
import { EmptyState, ErrorState, LoadingState } from '../components/common/StateViews';
import { SearchResultCard } from '../components/schedule/SearchResultCard';
import { useSavedSchedules } from '../context/SavedSchedulesContext';
import { scheduleService } from '../services/scheduleService';
import {
  ScheduleSummary,
  ScheduleType,
  SemesterNumber,
  University,
} from '../types/schedule';
import './SearchPage.css';

interface InputMeta {
  label: string;
  placeholder: string;
}

const INPUT_META_BY_TYPE: Record<ScheduleType, InputMeta> = {
  students: {
    label: 'ГРУПА',
    placeholder: 'Напр. КІ-306 або БД-302',
  },
  teachers: {
    label: 'ВИКЛАДАЧ',
    placeholder: 'Напр. Крамарчук А.П.',
  },
  electives: {
    label: 'ВИБІРКОВА ДИСЦИПЛІНА',
    placeholder: 'Напр. BIM-технології',
  },
  exams: {
    label: 'ГРУПА АБО ЕКЗАМЕН',
    placeholder: 'Напр. БД-302',
  },
};

export const SearchPage: React.FC = () => {
  const navigate = useNavigate();
  const { isSaved, toggleSchedule } = useSavedSchedules();

  const [universities, setUniversities] = useState<University[]>([]);
  const [selectedUniId, setSelectedUniId] = useState('nulp');
  const [uniDropdownOpen, setUniDropdownOpen] = useState(false);

  const [scheduleType, setScheduleType] = useState<ScheduleType>('students');
  const [query, setQuery] = useState('');
  const [semester, setSemester] = useState<SemesterNumber>(1);

  const [results, setResults] = useState<ScheduleSummary[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    scheduleService.getUniversities().then((list) => {
      setUniversities(list);
      if (list.length > 0 && !list.some((u) => u.id === selectedUniId)) {
        setSelectedUniId(list[0].id);
      }
    });
  }, [selectedUniId]);

  const selectedUni =
    universities.find((u) => u.id === selectedUniId) ?? universities[0];

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setLoading(true);
    setError(null);
    setHasSearched(true);

    try {
      const found = await scheduleService.searchSchedules({
        universityId: selectedUniId,
        type: scheduleType,
        query,
        semester,
      });
      setResults(found);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Помилка під час пошуку.');
    } finally {
      setLoading(false);
    }
  };

  const inputMeta = INPUT_META_BY_TYPE[scheduleType];

  return (
    <section className="search-page">
      <header className="search-header">
        <button
          type="button"
          className="icon-circle-btn"
          aria-label="Назад"
          onClick={() => navigate(-1)}
        >
          <ChevronLeftIcon size={20} />
        </button>

        <h1 className="search-page-title">Пошук</h1>

        <span className="search-header-spacer" />
      </header>

      <div className="search-layout">
        <form className="search-form" onSubmit={handleSearch}>
          <div className="search-section">
            <div className="section-label">УНІВЕРСИТЕТ</div>
            <div className="uni-dropdown-wrap">
              <button
                type="button"
                className="uni-select-btn"
                aria-expanded={uniDropdownOpen}
                onClick={() => setUniDropdownOpen((prev) => !prev)}
              >
                <span className="uni-crest">
                  {selectedUni?.shortName ?? 'ВНЗ'}
                </span>
                <span className="uni-info">
                  <div className="uni-name">
                    {selectedUni?.name ?? 'Оберіть університет'}
                  </div>
                  <div className="uni-city">{selectedUni?.city ?? ''}</div>
                </span>
                <span className="uni-chevron">
                  <ChevronUpDownIcon size={18} />
                </span>
              </button>

              {uniDropdownOpen && (
                <div className="uni-menu" role="listbox">
                  {universities.map((uni) => (
                    <button
                      key={uni.id}
                      type="button"
                      className={`uni-option ${
                        uni.id === selectedUniId ? 'uni-option--active' : ''
                      }`}
                      onClick={() => {
                        setSelectedUniId(uni.id);
                        setUniDropdownOpen(false);
                      }}
                    >
                      <div className="uni-option-name">{uni.name}</div>
                      <div className="uni-option-city">{uni.city}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="search-section">
            <div className="section-label">ТИП РОЗКЛАДУ</div>
            <div className="type-grid">
              <button
                type="button"
                className={`type-btn ${
                  scheduleType === 'students' ? 'type-btn--active' : ''
                }`}
                onClick={() => setScheduleType('students')}
              >
                <span className="type-btn-icon">
                  <CalendarGridIcon size={19} />
                </span>
                <span>Студенти</span>
              </button>

              <button
                type="button"
                className={`type-btn ${
                  scheduleType === 'electives' ? 'type-btn--active' : ''
                }`}
                onClick={() => setScheduleType('electives')}
              >
                <span className="type-btn-icon">
                  <BookIcon size={19} />
                </span>
                <span>Вибіркові</span>
              </button>

              <button
                type="button"
                className={`type-btn ${
                  scheduleType === 'exams' ? 'type-btn--active' : ''
                }`}
                onClick={() => setScheduleType('exams')}
              >
                <span className="type-btn-icon">
                  <GraduationCapIcon size={20} />
                </span>
                <span>Екзамени</span>
              </button>

              <button
                type="button"
                className={`type-btn ${
                  scheduleType === 'teachers' ? 'type-btn--active' : ''
                }`}
                onClick={() => setScheduleType('teachers')}
              >
                <span className="type-btn-icon">
                  <UserIcon size={19} />
                </span>
                <span>Викладачі</span>
              </button>
            </div>
          </div>

          <div className="search-section">
            <label htmlFor="schedule-search-input" className="section-label">
              {inputMeta.label}
            </label>
            <input
              id="schedule-search-input"
              type="text"
              className="search-text-input"
              placeholder={inputMeta.placeholder}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className="search-section">
            <div className="section-label">СЕМЕСТР</div>
            <div className="semester-track" role="group" aria-label="Вибір семестру">
              <button
                type="button"
                className={`semester-btn ${semester === 1 ? 'semester-btn--active' : ''}`}
                onClick={() => setSemester(1)}
              >
                1-й семестр
              </button>
              <button
                type="button"
                className={`semester-btn ${semester === 2 ? 'semester-btn--active' : ''}`}
                onClick={() => setSemester(2)}
              >
                2-й семестр
              </button>
            </div>
          </div>

          <button type="submit" className="search-submit-btn">
            <SearchIcon size={18} />
            <span>Пошук</span>
          </button>
        </form>

        <div className="search-results-area">
          <div className="section-label">РЕЗУЛЬТАТИ ПОШУКУ</div>

          {loading ? (
            <LoadingState message="Пошук розкладу..." />
          ) : error ? (
            <ErrorState message={error} onRetry={() => handleSearch()} />
          ) : !hasSearched ? (
            <div className="search-hint-box">
              Оберіть університет, тип розкладу, введіть запит (або залиште поле
              порожнім для перегляду всіх доступних варіантів) і натисніть{' '}
              <strong>«Пошук»</strong>.
            </div>
          ) : results.length === 0 ? (
            <EmptyState
              title="Нічого не знайдено"
              description="Перевірте коректність назви групи або спробуйте інший семестр."
            />
          ) : (
            <div className="search-results-list">
              {results.map((item) => (
                <SearchResultCard
                  key={item.id}
                  schedule={item}
                  isSaved={isSaved(item.id)}
                  onOpen={(id) => navigate(`/schedule/${id}`)}
                  onToggleSave={toggleSchedule}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};