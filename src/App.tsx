import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bell,
  Calendar,
  Download,
  FileUp,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  DAYS_OF_WEEK,
  EventCategory,
  ParsedTextEvent,
  ScheduleItem,
  SearchDoc,
  SearchHit,
  WeekType,
  WorkloadSummary,
  evaluateWorkloadLocal,
  parseTextEventLocal,
  semanticSearchLocal,
} from './mlEngine';
import { QuickNlpBar } from './components/QuickNlpBar';
import { ReviewScheduleScreen } from './components/ReviewScheduleScreen';
import { UploadScheduleModal } from './components/UploadScheduleModal';
import { WorkloadWidget } from './components/WorkloadWidget';

type ActiveTab = 'schedule' | 'nlp' | 'search' | 'analytics';

interface NotificationItem {
  id: string;
  eventId: string;
  title: string;
  message: string;
  kind: 'class_soon' | 'deadline_soon';
  triggerAt: string;
  createdAt: string;
  isRead: boolean;
}

const WEEK_LABELS: Record<WeekType, string> = {
  both: 'Щотижня',
  numerator: 'Чисельник',
  denominator: 'Знаменник',
};

const PRIORITY_LABELS: Record<'high' | 'medium' | 'low', string> = {
  high: 'Високий',
  medium: 'Середній',
  low: 'Низький',
};

const RISK_LABELS: Record<'low' | 'moderate' | 'high' | 'critical', { text: string; tone: string }> = {
  low: { text: 'Низький ризик', tone: 'text-emerald-700' },
  moderate: { text: 'Помірне навантаження', tone: 'text-amber-700' },
  high: { text: 'Високий ризик вигорання', tone: 'text-orange-700' },
  critical: { text: 'Критичне перевантаження', tone: 'text-red-700' },
};

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('schedule');
  const [weekFilter, setWeekFilter] = useState<'all' | WeekType>('all');
  const [scheduleItems, setScheduleItems] = useState<ScheduleItem[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [statusMessage, setStatusMessage] = useState('');

  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [reviewPayload, setReviewPayload] = useState<{
    filename: string;
    warnings: string[];
    events: ScheduleItem[];
  } | null>(null);

  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const [naturalText, setNaturalText] = useState(
    "У п'ятницю о 14:30 дедлайн здачі лабораторної з баз даних в ауд. 305",
  );
  const [referenceDate, setReferenceDate] = useState('2026-12-15');
  const [parsedEvent, setParsedEvent] = useState<ParsedTextEvent | null>(() =>
    parseTextEventLocal("У п'ятницю о 14:30 дедлайн здачі лабораторної з баз даних в ауд. 305", '2026-12-15'),
  );
  const [addedFeedback, setAddedFeedback] = useState('');

  const [notes, setNotes] = useState<SearchDoc[]>([]);
  const [searchQuery, setSearchQuery] = useState('лабораторна база даних');
  const [searchScope, setSearchScope] = useState<'all' | 'schedule' | 'note'>('all');
  const [searchResults, setSearchResults] = useState<SearchHit[]>([]);
  const [newNoteTitle, setNewNoteTitle] = useState('');
  const [newNoteContent, setNewNoteContent] = useState('');

  const [targetHours, setTargetHours] = useState(30);
  const [workload, setWorkload] = useState<WorkloadSummary>(() => evaluateWorkloadLocal([], 30));

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetch('/api/notifications');
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications || []);
        setUnreadCount(Number(data.unreadCount || 0));
      }
    } catch {
      // Ignore transient offline errors
    }
  }, []);

  const refreshWorkload = useCallback(async (items: ScheduleItem[], target: number) => {
    try {
      const res = await fetch('/api/ml/analytics/workload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ events: items, targetWeeklyHours: target }),
      });
      if (res.ok) {
        const data = await res.json();
        setWorkload(data);
        return;
      }
    } catch {
      // Fallback to local calculation
    }
    setWorkload(evaluateWorkloadLocal(items, target));
  }, []);

  const loadInitialData = useCallback(async () => {
    setLoadingEvents(true);
    try {
      const [eventsRes, notesRes] = await Promise.all([
        fetch('/api/schedule/events'),
        fetch('/api/notes'),
      ]);
      if (eventsRes.ok) {
        const data = await eventsRes.json();
        const loaded: ScheduleItem[] = data.events || [];
        setScheduleItems(loaded);
        await refreshWorkload(loaded, 30);
      }
      if (notesRes.ok) {
        const notesData = await notesRes.json();
        setNotes(notesData.notes || []);
      }
      await fetchNotifications();
    } finally {
      setLoadingEvents(false);
    }
  }, [fetchNotifications, refreshWorkload]);

  useEffect(() => {
    void loadInitialData();
  }, [loadInitialData]);

  useEffect(() => {
    void refreshWorkload(scheduleItems, targetHours);
  }, [scheduleItems, targetHours, refreshWorkload]);

  useEffect(() => {
    let active = true;
    const runSearch = async () => {
      try {
        const res = await fetch('/api/ml/search/query', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: searchQuery, docType: searchScope, topK: 8 }),
        });
        if (res.ok && active) {
          const data = await res.json();
          setSearchResults(data.results || []);
          return;
        }
      } catch {
        // Fallback below
      }
      if (!active) return;
      const scheduleDocs: SearchDoc[] = scheduleItems.map((item) => ({
        id: item.id,
        docType: 'schedule',
        title: `${item.subject} (${item.lessonType})`,
        content: `${item.day}, ${item.timeRange}, ${item.room || 'аудиторія не вказана'} ${item.teacher}`.trim(),
        day: item.day,
      }));
      setSearchResults(semanticSearchLocal([...scheduleDocs, ...notes], searchQuery, searchScope));
    };
    void runSearch();
    return () => {
      active = false;
    };
  }, [searchQuery, searchScope, scheduleItems, notes]);

  const filteredSchedule = useMemo(() => {
    if (weekFilter === 'all') return scheduleItems;
    return scheduleItems.filter((item) => item.weekType === 'both' || item.weekType === weekFilter);
  }, [scheduleItems, weekFilter]);

  function parsedToScheduleItem(parsed: ParsedTextEvent, fallbackText: string): ScheduleItem & { eventDate?: string | null } {
    const weekdayNames = ['Неділя', 'Понеділок', 'Вівторок', 'Середа', 'Четвер', "П'ятниця", 'Субота'];
    let targetDay = 'Понеділок';
    if (parsed.entities.date) {
      const d = new Date(`${parsed.entities.date}T12:00:00`);
      if (!Number.isNaN(d.getTime())) {
        targetDay = weekdayNames[d.getDay()] ?? 'Понеділок';
      }
    }

    const startTime = parsed.entities.time ?? '14:30';
    const hourNum = Number(startTime.split(':')[0] || 14);
    return {
      id: `nlp-${Date.now()}`,
      day: targetDay,
      pairNumber: Math.min(6, Math.max(1, Math.floor((hourNum - 7) / 2) + 1)),
      timeRange: parsed.entities.endTime ? `${startTime} - ${parsed.entities.endTime}` : startTime,
      weekType: 'both',
      subject: parsed.entities.subject || parsed.title || fallbackText,
      lessonType: parsed.entities.eventType || parsed.category,
      room: parsed.entities.room || 'Уточнюється',
      teacher: '',
      category: parsed.category,
      priority: parsed.priority,
      durationHours: parsed.category === 'Дедлайн' ? 2.0 : 1.5,
      startHour: Number.isNaN(hourNum) ? 14 : hourNum,
      confidence: parsed.categoryConfidence,
      eventDate: parsed.entities.date,
    };
  }

  async function persistSingleParsedEvent(parsed: ParsedTextEvent, rawText: string) {
    const payload = parsedToScheduleItem(parsed, rawText);
    const res = await fetch('/api/schedule/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const data = await res.json();
      setScheduleItems((prev) => [...prev, data.event]);
      setStatusMessage(`Додано до розкладу: ${data.event.subject} (${data.event.day}, ${data.event.timeRange}).`);
      await fetchNotifications();
    }
  }

  async function handleConfirmBulkImport(events: ScheduleItem[], replaceExisting: boolean) {
    const res = await fetch('/api/schedule/events/bulk', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ events, replaceExisting }),
    });
    if (res.ok) {
      const listRes = await fetch('/api/schedule/events');
      if (listRes.ok) {
        const listData = await listRes.json();
        setScheduleItems(listData.events || []);
      }
      setStatusMessage(`Збережено занять у розклад: ${events.length}.`);
      setReviewPayload(null);
      setActiveTab('schedule');
      await fetchNotifications();
    }
  }

  async function handleRemoveScheduleItem(id: string) {
    const res = await fetch(`/api/schedule/events/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res.ok) {
      setScheduleItems((prev) => prev.filter((item) => item.id !== id));
      await fetchNotifications();
    }
  }

  async function handleParseTextEvent(e: React.FormEvent) {
    e.preventDefault();
    if (!naturalText.trim()) return;
    setAddedFeedback('');

    try {
      const response = await fetch('/api/ml/parse-text-event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: naturalText, reference_date: referenceDate }),
      });
      if (response.ok) {
        const data = await response.json();
        setParsedEvent({
          title: data.title,
          category: data.category,
          priority: data.priority,
          categoryConfidence: data.categoryConfidence ?? data.category_confidence ?? 0.9,
          entities: {
            date: data.entities?.date ?? null,
            time: data.entities?.time ?? null,
            endTime: data.entities?.endTime ?? data.entities?.end_time ?? null,
            subject: data.entities?.subject ?? null,
            room: data.entities?.room ?? null,
            eventType: data.entities?.eventType ?? data.entities?.event_type ?? null,
          },
        });
        return;
      }
    } catch {
      // Fallback below
    }
    setParsedEvent(parseTextEventLocal(naturalText, referenceDate));
  }

  async function handleAddParsedFromTab() {
    if (!parsedEvent) return;
    await persistSingleParsedEvent(parsedEvent, naturalText);
    setAddedFeedback(`Подію «${parsedEvent.title}» збережено в розклад.`);
  }

  async function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    if (!newNoteTitle.trim() || !newNoteContent.trim()) return;
    const res = await fetch('/api/notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: newNoteTitle.trim(), content: newNoteContent.trim() }),
    });
    if (res.ok) {
      const data = await res.json();
      setNotes((prev) => [data.note, ...prev]);
      setNewNoteTitle('');
      setNewNoteContent('');
    }
  }

  async function handleScanNotifications() {
    const res = await fetch('/api/notifications/scan', { method: 'POST' });
    if (res.ok) {
      const data = await res.json();
      setNotifications(data.notifications || []);
      setUnreadCount(Number(data.unreadCount || 0));
    }
  }

  async function handleMarkAllRead() {
    await fetch('/api/notifications/read-all', { method: 'POST' });
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
  }

  const navItems: Array<{ id: ActiveTab; label: string; icon: React.ReactNode }> = [
    { id: 'schedule', label: 'Розклад занять', icon: <Calendar className="h-4 w-4" /> },
    { id: 'nlp', label: 'Запис текстом', icon: <Sparkles className="h-4 w-4" /> },
    { id: 'search', label: 'Розумний пошук', icon: <Search className="h-4 w-4" /> },
    { id: 'analytics', label: 'Навантаження тижня', icon: <Activity className="h-4 w-4" /> },
  ];

  const maxDailyHour = Math.max(...Object.values(workload.dailyHours), 6);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3.5 sm:gap-8 sm:px-6 sm:py-4">
          <a href="#top" className="truncate text-base font-bold tracking-tight text-slate-900 sm:text-lg whitespace-nowrap shrink">
            Університетський розклад
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => setActiveTab('schedule')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 ${activeTab === 'schedule' ? 'text-slate-900 underline underline-offset-8' : ''}`}
            >
              Розклад
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('nlp')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 ${activeTab === 'nlp' ? 'text-slate-900 underline underline-offset-8' : ''}`}
            >
              Додати текстом
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('search')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 ${activeTab === 'search' ? 'text-slate-900 underline underline-offset-8' : ''}`}
            >
              Пошук
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('analytics')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 ${activeTab === 'analytics' ? 'text-slate-900 underline underline-offset-8' : ''}`}
            >
              Навантаження
            </button>
          </nav>

          <button
            type="button"
            onClick={() => setUploadModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 sm:gap-2 sm:px-4 sm:py-2 sm:text-sm whitespace-nowrap shrink-0"
          >
            <FileUp className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span className="sm:hidden">Фото / PDF</span>
            <span className="hidden sm:inline">Завантажити фото / PDF</span>
          </button>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 py-6 sm:px-6 sm:py-8 lg:grid-cols-[240px_1fr]">
        <aside className="space-y-6">
          <div className="space-y-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setReviewPayload(null);
                  setActiveTab(item.id);
                }}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors whitespace-nowrap ${
                  activeTab === item.id && !reviewPayload
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </div>

          <div className="border-t border-slate-200 pt-5 space-y-3 text-sm">
            <p className="font-medium text-slate-900">Зведення тижня</p>
            <div className="space-y-2 text-slate-600">
              <div className="flex items-center justify-between">
                <span>Занять і подій</span>
                <span className="font-mono tabular-nums font-medium text-slate-900">{scheduleItems.length}</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Годин на тиждень</span>
                <span className="font-mono tabular-nums font-medium text-slate-900">{workload.totalHours}</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Рівень втоми</span>
                <span className={`font-mono tabular-nums font-semibold ${RISK_LABELS[workload.riskLevel].tone}`}>
                  {workload.burnoutScore} / 100
                </span>
              </div>
            </div>
          </div>
        </aside>

        <main className="min-w-0 space-y-6">
          <QuickNlpBar onSaveParsedEvent={persistSingleParsedEvent} />

          {reviewPayload ? (
            <ReviewScheduleScreen
              filename={reviewPayload.filename}
              warnings={reviewPayload.warnings}
              initialEvents={reviewPayload.events}
              onCancel={() => setReviewPayload(null)}
              onConfirmImport={handleConfirmBulkImport}
            />
          ) : (
            <>
              {activeTab === 'schedule' && (
                <section className="space-y-6">
                  <WorkloadWidget
                    workload={workload}
                    onOpenFullAnalytics={() => setActiveTab('analytics')}
                  />

                  <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                        Тижневий розклад занять
                      </h1>
                      <p className="mt-1 text-sm text-slate-600">
                        {statusMessage || 'Збережені заняття та дедлайни. Можна редагувати, додати в календар або завантажити з фото.'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setNotificationsOpen((prev) => !prev)}
                        className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0"
                      >
                        <Bell className="h-4 w-4" />
                        <span>Сповіщення ({unreadCount})</span>
                      </button>

                      <a
                        href="/api/schedule/export.ics"
                        download="university-schedule.ics"
                        className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0"
                      >
                        <Download className="h-4 w-4" />
                        <span>Експорт у календар</span>
                      </a>
                    </div>
                  </div>

                  {notificationsOpen && (
                    <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                        <h2 className="text-sm font-semibold text-slate-900">
                          Нагадування про пари та дедлайни
                        </h2>
                        <div className="flex items-center gap-3 text-xs">
                          <button
                            type="button"
                            onClick={handleScanNotifications}
                            className="font-medium text-slate-700 underline underline-offset-4 hover:text-slate-900"
                          >
                            Перевірити зараз
                          </button>
                          <button
                            type="button"
                            onClick={handleMarkAllRead}
                            className="font-medium text-slate-600 hover:text-slate-900"
                          >
                            Позначити прочитаними
                          </button>
                        </div>
                      </div>

                      {notifications.length === 0 ? (
                        <p className="text-sm text-slate-500">
                          На найближчий час сповіщень про пари або термінові дедлайни немає.
                        </p>
                      ) : (
                        <ul className="divide-y divide-slate-100">
                          {notifications.map((note) => (
                            <li key={note.id} className="flex items-start justify-between gap-4 py-2.5 text-sm">
                              <div>
                                <p className={`font-medium ${note.isRead ? 'text-slate-600' : 'text-slate-900'}`}>
                                  {note.title}
                                </p>
                                <p className="text-xs text-slate-500">{note.message}</p>
                              </div>
                              <span className="text-xs text-slate-500 whitespace-nowrap">
                                {note.isRead ? 'Прочитано' : 'Нове'}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-3">
                    <span className="text-xs font-medium text-slate-600">
                      Показано занять: <strong className="font-mono tabular-nums text-slate-900">{filteredSchedule.length}</strong>
                    </span>

                    <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                      {(
                        [
                          ['all', 'Усі тижні'],
                          ['numerator', 'Чисельник'],
                          ['denominator', 'Знаменник'],
                        ] as const
                      ).map(([value, label]) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setWeekFilter(value)}
                          className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                            weekFilter === value
                              ? 'bg-white text-slate-900 shadow-sm'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {loadingEvents ? (
                    <div className="rounded-lg border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                      Завантаження розкладу...
                    </div>
                  ) : filteredSchedule.length === 0 ? (
                    <div className="rounded-lg border border-slate-200 bg-white p-10 text-center">
                      <p className="text-sm font-medium text-slate-900">Немає занять для обраного фільтра</p>
                      <p className="mt-1 text-sm text-slate-500">
                        Оберіть «Усі тижні», додайте подію через рядок зверху або завантажте фото розкладу.
                      </p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                      <table className="w-full border-collapse text-left text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                            <th className="px-4 py-3 font-medium">День і час</th>
                            <th className="px-4 py-3 font-medium">Предмет і формат</th>
                            <th className="px-4 py-3 font-medium">Аудиторія</th>
                            <th className="px-4 py-3 font-medium">Тиждень</th>
                            <th className="px-4 py-3 font-medium text-right">Дія</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {filteredSchedule.map((item) => (
                            <tr key={item.id} className="hover:bg-slate-50">
                              <td className="px-4 py-3 align-top whitespace-nowrap">
                                <div className="font-medium text-slate-900">{item.day}</div>
                                <div className="font-mono text-xs tabular-nums text-slate-500">
                                  {item.pairNumber} пара · {item.timeRange}
                                </div>
                              </td>
                              <td className="px-4 py-3 align-top">
                                <div className="font-medium text-slate-900">{item.subject}</div>
                                <div className="text-xs text-slate-500">
                                  {item.lessonType}
                                  {item.teacher ? ` · ${item.teacher}` : ''}
                                  {` · ${item.category}`}
                                </div>
                              </td>
                              <td className="px-4 py-3 align-top text-slate-700 whitespace-nowrap">
                                {item.room || '—'}
                              </td>
                              <td className="px-4 py-3 align-top text-slate-600 whitespace-nowrap">
                                {WEEK_LABELS[item.weekType]}
                              </td>
                              <td className="px-4 py-3 align-top text-right">
                                <button
                                  type="button"
                                  onClick={() => handleRemoveScheduleItem(item.id)}
                                  aria-label={`Видалити ${item.subject}`}
                                  className="inline-flex items-center justify-center rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-red-600"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              )}

              {activeTab === 'nlp' && (
                <section className="space-y-6">
                  <div>
                    <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                      Додавання події звичайним текстом
                    </h1>
                    <p className="mt-1 text-sm text-slate-600">
                      Напишіть фразу так, як ви зазвичай її кажете — система сама визначить дату, час, предмет, аудиторію та важливість.
                    </p>
                  </div>

                  <form onSubmit={handleParseTextEvent} className="space-y-4 rounded-lg border border-slate-200 bg-white p-6">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_200px]">
                      <div>
                        <label htmlFor="nlp-input" className="block text-sm font-medium text-slate-700">
                          Текст події
                        </label>
                        <input
                          id="nlp-input"
                          type="text"
                          value={naturalText}
                          onChange={(e) => setNaturalText(e.target.value)}
                          placeholder="Наприклад: Завтра о 14:30 лабораторна з баз даних в ауд. 305"
                          className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                        />
                      </div>
                      <div>
                        <label htmlFor="ref-date" className="block text-sm font-medium text-slate-700">
                          Відлік від дати
                        </label>
                        <input
                          id="ref-date"
                          type="date"
                          value={referenceDate}
                          onChange={(e) => setReferenceDate(e.target.value)}
                          className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap gap-2 text-xs text-slate-600">
                        {[
                          'Завтра о 10:05 лекція з вищої математики в ауд. 412а',
                          'У середу о 18:00 тренування в спортзалі',
                          'Терміново здати курсову з баз даних до 18.12',
                        ].map((example) => (
                          <button
                            key={example}
                            type="button"
                            onClick={() => {
                              setNaturalText(example);
                              setParsedEvent(parseTextEventLocal(example, referenceDate));
                              setAddedFeedback('');
                            }}
                            className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-left transition-colors hover:bg-slate-100"
                          >
                            {example}
                          </button>
                        ))}
                      </div>

                      <button
                        type="submit"
                        className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
                      >
                        Розпізнати
                      </button>
                    </div>
                  </form>

                  {parsedEvent && (
                    <div className="space-y-5 rounded-lg border border-slate-200 bg-white p-6">
                      <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <p className="text-xs font-medium text-slate-500">Розпізнана подія</p>
                          <h2 className="mt-0.5 text-lg font-semibold text-slate-900">{parsedEvent.title}</h2>
                        </div>

                        <div className="flex items-center gap-4 text-sm text-slate-700">
                          <span>
                            Категорія: <strong className="font-semibold text-slate-900">{parsedEvent.category}</strong>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            Важливість:{' '}
                            <strong className="font-semibold text-slate-900">{PRIORITY_LABELS[parsedEvent.priority]}</strong>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums text-slate-500">
                            {Math.round(parsedEvent.categoryConfidence * 100)}%
                          </span>
                        </div>
                      </div>

                      <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-5">
                        <div>
                          <dt className="text-slate-500">Дата</dt>
                          <dd className="mt-1 font-mono tabular-nums font-medium text-slate-900">
                            {parsedEvent.entities.date || 'Не вказано'}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-500">Час</dt>
                          <dd className="mt-1 font-mono tabular-nums font-medium text-slate-900">
                            {parsedEvent.entities.time || 'Не вказано'}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-500">Предмет</dt>
                          <dd className="mt-1 font-medium text-slate-900">
                            {parsedEvent.entities.subject || 'Не вказано'}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-500">Аудиторія</dt>
                          <dd className="mt-1 font-medium text-slate-900">
                            {parsedEvent.entities.room || 'Не вказано'}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-500">Тип події</dt>
                          <dd className="mt-1 font-medium text-slate-900">
                            {parsedEvent.entities.eventType || 'Загальне'}
                          </dd>
                        </div>
                      </dl>

                      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-4">
                        <p className="text-sm text-emerald-700">{addedFeedback}</p>
                        <button
                          type="button"
                          onClick={handleAddParsedFromTab}
                          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
                        >
                          Додати до розкладу
                        </button>
                      </div>
                    </div>
                  )}
                </section>
              )}

              {activeTab === 'search' && (
                <section className="space-y-6">
                  <div>
                    <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                      Розумний пошук по розкладу і нотатках
                    </h1>
                    <p className="mt-1 text-sm text-slate-600">
                      Знаходить потрібні заняття й нотатки за змістом, навіть якщо слова сформульовані інакше.
                    </p>
                  </div>

                  <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Пошук по предмету, нотатках або місцю проведення..."
                        aria-label="Пошук за змістом"
                        className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                      />
                    </div>

                    <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                      {(
                        [
                          ['all', 'Усе'],
                          ['schedule', 'Розклад'],
                          ['note', 'Нотатки'],
                        ] as const
                      ).map(([scope, label]) => (
                        <button
                          key={scope}
                          type="button"
                          onClick={() => setSearchScope(scope)}
                          className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                            searchScope === scope
                              ? 'bg-white text-slate-900 shadow-sm'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
                    <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
                      {searchResults.map((hit) => (
                        <div key={hit.id} className="p-4">
                          <div className="flex items-center justify-between gap-4">
                            <h2 className="text-sm font-semibold text-slate-900">{hit.title}</h2>
                            <span className="font-mono text-xs tabular-nums text-slate-500">
                              збіг {Math.round(hit.score * 100)}%
                            </span>
                          </div>
                          <p className="mt-1 text-sm text-slate-600">{hit.content}</p>
                          <p className="mt-1.5 text-xs text-slate-500">
                            {hit.docType === 'schedule' ? 'Розклад' : 'Нотатка'}
                            {hit.day ? ` · ${hit.day}` : ''}
                          </p>
                        </div>
                      ))}
                    </div>

                    <form onSubmit={handleAddNote} className="h-fit space-y-3 rounded-lg border border-slate-200 bg-white p-4">
                      <h2 className="text-sm font-semibold text-slate-900">Нова нотатка</h2>
                      <div>
                        <label htmlFor="note-title" className="block text-xs font-medium text-slate-600">
                          Заголовок
                        </label>
                        <input
                          id="note-title"
                          type="text"
                          value={newNoteTitle}
                          onChange={(e) => setNewNoteTitle(e.target.value)}
                          placeholder="Наприклад: Курсова з мереж"
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                        />
                      </div>
                      <div>
                        <label htmlFor="note-body" className="block text-xs font-medium text-slate-600">
                          Текст нотатки
                        </label>
                        <textarea
                          id="note-body"
                          rows={3}
                          value={newNoteContent}
                          onChange={(e) => setNewNoteContent(e.target.value)}
                          placeholder="Що потрібно підготувати..."
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                        />
                      </div>
                      <button
                        type="submit"
                        className="w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800"
                      >
                        Зберегти нотатку
                      </button>
                    </form>
                  </div>
                </section>
              )}

              {activeTab === 'analytics' && (
                <section className="space-y-6">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                        Тижневе навантаження та баланс відпочинку
                      </h1>
                      <p className="mt-1 text-sm text-slate-600">
                        Оцінка враховує кількість пар, термінові завдання, заняття без перерв та час на відновлення.
                      </p>
                    </div>

                    <div className="flex items-center gap-2 text-sm">
                      <label htmlFor="target-hours" className="text-slate-600 whitespace-nowrap">
                        Ціль годин на тиждень:
                      </label>
                      <input
                        id="target-hours"
                        type="number"
                        min={10}
                        max={70}
                        value={targetHours}
                        onChange={(e) => setTargetHours(Math.max(10, Number(e.target.value) || 30))}
                        className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono tabular-nums text-sm text-slate-900"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                    <div className="rounded-lg border border-slate-200 bg-white p-4">
                      <p className="text-xs font-medium text-slate-500">Загальне навантаження</p>
                      <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                        {workload.workloadScore} / 100
                      </p>
                      <p className="mt-1 text-xs text-slate-500">{workload.studyHours} навчальних год</p>
                    </div>

                    <div className="rounded-lg border border-slate-200 bg-white p-4">
                      <p className="text-xs font-medium text-slate-500">Рівень втоми</p>
                      <p className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${RISK_LABELS[workload.riskLevel].tone}`}>
                        {workload.burnoutScore} / 100
                      </p>
                      <p className={`mt-1 text-xs font-medium ${RISK_LABELS[workload.riskLevel].tone}`}>
                        {RISK_LABELS[workload.riskLevel].text}
                      </p>
                    </div>

                    <div className="rounded-lg border border-slate-200 bg-white p-4">
                      <p className="text-xs font-medium text-slate-500">Піковий день</p>
                      <p className="mt-2 text-xl font-semibold text-slate-900">{workload.peakDay || '—'}</p>
                      <p className="mt-1 font-mono text-xs tabular-nums text-slate-500">
                        {workload.peakDayHours} год занять
                      </p>
                    </div>

                    <div className="rounded-lg border border-slate-200 bg-white p-4">
                      <p className="text-xs font-medium text-slate-500">Щільність та дедлайни</p>
                      <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                        {workload.deadlineCount} дедл.
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Серій 3+ пар поспіль: {workload.backToBackStreaks}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                    <div className="rounded-lg border border-slate-200 bg-white p-5">
                      <h2 className="text-sm font-semibold text-slate-900">Розподіл годин по днях тижня</h2>
                      <div className="mt-4 space-y-3">
                        {DAYS_OF_WEEK.map((day) => {
                          const hours = workload.dailyHours[day] ?? 0;
                          const widthPercent = Math.min(100, Math.round((hours / maxDailyHour) * 100));
                          return (
                            <div key={day} className="grid grid-cols-[110px_1fr_52px] items-center gap-3 text-sm">
                              <span className="text-slate-700">{day}</span>
                              <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                                <div
                                  className="h-full rounded-full bg-slate-900 transition-all"
                                  style={{ width: `${widthPercent}%` }}
                                />
                              </div>
                              <span className="text-right font-mono text-xs tabular-nums text-slate-600">
                                {hours.toFixed(1)} год
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-5 rounded-lg border border-slate-200 bg-white p-5">
                      <div>
                        <h2 className="text-sm font-semibold text-slate-900">Години за категоріями</h2>
                        <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                          {(Object.entries(workload.hoursByCategory) as Array<[EventCategory, number]>).map(
                            ([category, hours]) => (
                              <div key={category} className="flex items-center justify-between border-b border-slate-100 pb-2">
                                <span className="text-slate-600">{category}</span>
                                <span className="font-mono tabular-nums font-medium text-slate-900">{hours} год</span>
                              </div>
                            ),
                          )}
                        </div>
                      </div>

                      <div>
                        <h2 className="text-sm font-semibold text-slate-900">Рекомендації</h2>
                        <ul className="mt-2 space-y-2 text-sm text-slate-600">
                          {workload.recommendations.map((rec) => (
                            <li key={rec} className="leading-relaxed">
                              • {rec}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                </section>
              )}
            </>
          )}
        </main>
      </div>

      <UploadScheduleModal
        isOpen={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        onParsedReady={(events, filename, warnings) => {
          setUploadModalOpen(false);
          setReviewPayload({ events, filename, warnings });
        }}
      />
    </div>
  );
}
