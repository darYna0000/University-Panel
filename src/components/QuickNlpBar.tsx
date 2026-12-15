import React, { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { ParsedTextEvent, parseTextEventLocal } from '../mlEngine';

interface QuickNlpBarProps {
  onSaveParsedEvent: (parsed: ParsedTextEvent, rawText: string) => Promise<void>;
}

const PRIORITY_UA: Record<'high' | 'medium' | 'low', string> = {
  high: 'Високий',
  medium: 'Середній',
  low: 'Низький',
};

export function QuickNlpBar({ onSaveParsedEvent }: QuickNlpBarProps) {
  const [text, setText] = useState('');
  const [preview, setPreview] = useState<ParsedTextEvent | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    const trimmed = text.trim();
    if (trimmed.length < 3) {
      setPreview(null);
      return;
    }

    const todayIso = new Date().toISOString().slice(0, 10);
    setPreview(parseTextEventLocal(trimmed, todayIso));

    const timer = setTimeout(async () => {
      try {
        const res = await fetch('/api/ml/parse-text-event', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: trimmed, reference_date: todayIso }),
        });
        if (res.ok) {
          const data = await res.json();
          setPreview({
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
        }
      } catch {
        // Keep instant local preview on transient error
      }
    }, 180);

    return () => clearTimeout(timer);
  }, [text]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!preview || !text.trim() || saving) return;
    setSaving(true);
    setFeedback('');
    try {
      await onSaveParsedEvent(preview, text.trim());
      setFeedback(`Збережено: ${preview.title}`);
      setText('');
      setPreview(null);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-label="Швидке створення події текстом" className="rounded-lg border border-slate-200 bg-white p-4">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Sparkles className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setFeedback('');
            }}
            placeholder="Швидке додавання: наприклад, «Завтра о 14:30 дедлайн з баз даних в ауд. 305»"
            aria-label="Швидке додавання події"
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>

        <button
          type="submit"
          disabled={!preview || saving}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300 whitespace-nowrap shrink-0"
        >
          {saving ? 'Збереження...' : 'Зберегти в розклад'}
        </button>
      </form>

      {preview && (
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
          <span className="font-medium text-slate-900">Розпізнано:</span>
          <span>
            Категорія: <strong className="font-semibold text-slate-900">{preview.category}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Важливість: <strong className="font-semibold text-slate-900">{PRIORITY_UA[preview.priority]}</strong>
          </span>
          {preview.entities.date && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">Дата: {preview.entities.date}</span>
            </>
          )}
          {preview.entities.time && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">Час: {preview.entities.time}</span>
            </>
          )}
          {preview.entities.subject && (
            <>
              <span aria-hidden="true">·</span>
              <span>Предмет: {preview.entities.subject}</span>
            </>
          )}
          {preview.entities.room && (
            <>
              <span aria-hidden="true">·</span>
              <span>Місце: {preview.entities.room}</span>
            </>
          )}
          {preview.entities.eventType && (
            <>
              <span aria-hidden="true">·</span>
              <span>Тип: {preview.entities.eventType}</span>
            </>
          )}
        </div>
      )}

      {!preview && feedback && <p className="mt-2.5 text-xs font-medium text-emerald-700">{feedback}</p>}
    </section>
  );
}
