import { useState } from 'react';
import { Check, Trash2, X } from 'lucide-react';
import { PAIR_TIMES, ScheduleItem, WeekType } from '../mlEngine';

interface DraftRow extends ScheduleItem {
  selected: boolean;
}

interface ReviewScheduleScreenProps {
  filename: string;
  warnings: string[];
  initialEvents: ScheduleItem[];
  onCancel: () => void;
  onConfirmImport: (events: ScheduleItem[], replaceExisting: boolean) => Promise<void>;
}

const WEEKDAY_OPTIONS = ['Понеділок', 'Вівторок', 'Середа', 'Четвер', "П'ятниця", 'Субота'];
const LESSON_TYPE_OPTIONS = ['Лекція', 'Практика', 'Лабораторна', 'Семінар', 'Дедлайн'];

export function ReviewScheduleScreen({
  filename,
  warnings,
  initialEvents,
  onCancel,
  onConfirmImport,
}: ReviewScheduleScreenProps) {
  const [rows, setRows] = useState<DraftRow[]>(() =>
    initialEvents.map((ev) => ({ ...ev, selected: true })),
  );
  const [replaceExisting, setReplaceExisting] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const selectedCount = rows.filter((row) => row.selected).length;

  function updateRow(id: string, patch: Partial<DraftRow>) {
    setRows((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        const updated = { ...row, ...patch };
        if (patch.pairNumber !== undefined && PAIR_TIMES[patch.pairNumber]) {
          updated.timeRange = PAIR_TIMES[patch.pairNumber].label;
          updated.startHour = PAIR_TIMES[patch.pairNumber].startHour;
        }
        return updated;
      }),
    );
  }

  function removeRow(id: string) {
    setRows((prev) => prev.filter((row) => row.id !== id));
  }

  async function handleConfirm() {
    const confirmed = rows
      .filter((row) => row.selected)
      .map(({ selected: _selected, ...item }) => item);
    if (confirmed.length === 0 || submitting) return;
    setSubmitting(true);
    try {
      await onConfirmImport(confirmed, replaceExisting);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      aria-label="Перевірка та редагування розпізнаних пар"
      className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-4">
        <div>
          <p className="text-xs font-medium text-slate-500">Перевірка перед додаванням · {filename}</p>
          <h2 className="mt-0.5 text-xl font-semibold text-slate-900">
            Редагування розпізнаних пар ({selectedCount} обрано)
          </h2>
          {warnings.length > 0 && (
            <p className="mt-1 text-xs text-amber-700">{warnings.join(' ')}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={replaceExisting}
              onChange={(e) => setReplaceExisting(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            <span>Замінити поточний розклад</span>
          </label>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0"
            >
              <X className="h-4 w-4" />
              <span>Скасувати</span>
            </button>

            <button
              type="button"
              disabled={selectedCount === 0 || submitting}
              onClick={handleConfirm}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:bg-slate-300 whitespace-nowrap shrink-0"
            >
              <Check className="h-4 w-4" />
              <span>{submitting ? 'Збереження...' : `Підтвердити та зберегти (${selectedCount})`}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
              <th className="px-2 py-2.5">Додати</th>
              <th className="px-2 py-2.5">День</th>
              <th className="px-2 py-2.5">Пара</th>
              <th className="px-2 py-2.5">Тиждень</th>
              <th className="px-2 py-2.5">Предмет</th>
              <th className="px-2 py-2.5">Тип</th>
              <th className="px-2 py-2.5">Аудиторія</th>
              <th className="px-2 py-2.5">Викладач</th>
              <th className="px-2 py-2.5 text-right">Дія</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {rows.map((row) => (
              <tr key={row.id} className={row.selected ? 'bg-white' : 'bg-slate-50 opacity-60'}>
                <td className="px-2 py-2">
                  <input
                    type="checkbox"
                    checked={row.selected}
                    aria-label={`Обрати ${row.subject}`}
                    onChange={(e) => updateRow(row.id, { selected: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                </td>
                <td className="px-1.5 py-2">
                  <select
                    aria-label="День тижня"
                    value={row.day}
                    onChange={(e) => updateRow(row.id, { day: e.target.value })}
                    className="rounded-md border border-slate-300 bg-white px-1.5 py-1 text-xs text-slate-900"
                  >
                    {WEEKDAY_OPTIONS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-1.5 py-2">
                  <select
                    aria-label="Номер пари"
                    value={row.pairNumber}
                    onChange={(e) => updateRow(row.id, { pairNumber: Number(e.target.value) })}
                    className="rounded-md border border-slate-300 bg-white px-1.5 py-1 font-mono text-xs text-slate-900"
                  >
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <option key={n} value={n}>
                        {n} пара
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-1.5 py-2">
                  <select
                    aria-label="Тип тижня"
                    value={row.weekType}
                    onChange={(e) => updateRow(row.id, { weekType: e.target.value as WeekType })}
                    className="rounded-md border border-slate-300 bg-white px-1.5 py-1 text-xs text-slate-900"
                  >
                    <option value="both">Щотижня</option>
                    <option value="numerator">Чисельник</option>
                    <option value="denominator">Знаменник</option>
                  </select>
                </td>
                <td className="px-1.5 py-2 min-w-[140px]">
                  <input
                    type="text"
                    aria-label="Назва предмета"
                    value={row.subject}
                    onChange={(e) => updateRow(row.id, { subject: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-2 py-1 text-xs font-medium text-slate-900"
                  />
                </td>
                <td className="px-1.5 py-2">
                  <select
                    aria-label="Тип заняття"
                    value={row.lessonType}
                    onChange={(e) => updateRow(row.id, { lessonType: e.target.value })}
                    className="rounded-md border border-slate-300 bg-white px-1.5 py-1 text-xs text-slate-900"
                  >
                    {LESSON_TYPE_OPTIONS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-1.5 py-2 min-w-[84px]">
                  <input
                    type="text"
                    aria-label="Аудиторія"
                    value={row.room}
                    onChange={(e) => updateRow(row.id, { room: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-2 py-1 text-xs text-slate-900"
                  />
                </td>
                <td className="px-1.5 py-2 min-w-[100px]">
                  <input
                    type="text"
                    aria-label="Викладач"
                    value={row.teacher}
                    onChange={(e) => updateRow(row.id, { teacher: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-2 py-1 text-xs text-slate-900"
                  />
                </td>
                <td className="px-2 py-2 text-right">
                  <button
                    type="button"
                    onClick={() => removeRow(row.id)}
                    aria-label={`Видалити рядок ${row.subject}`}
                    className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
