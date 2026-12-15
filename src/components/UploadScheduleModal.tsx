import React, { useState } from 'react';
import { FileUp, X } from 'lucide-react';
import { OCRBoxInput, ScheduleItem, reconstructGridFromBoxes } from '../mlEngine';

interface UploadScheduleModalProps {
  isOpen: boolean;
  onClose: () => void;
  onParsedReady: (events: ScheduleItem[], filename: string, warnings: string[]) => void;
}

const SAMPLE_PRESETS: Record<string, { label: string; filename: string; boxes: OCRBoxInput[] }> = {
  kn21: {
    label: 'Зразок КН-21 (з чисельником і знаменником)',
    filename: 'kn21-schedule.pdf',
    boxes: [
      { text: 'Понеділок', confidence: 0.99, x1: 140, y1: 20, x2: 310, y2: 50 },
      { text: 'Вівторок', confidence: 0.99, x1: 350, y1: 20, x2: 520, y2: 50 },
      { text: 'Середа', confidence: 0.98, x1: 560, y1: 20, x2: 730, y2: 50 },
      { text: 'Четвер', confidence: 0.99, x1: 770, y1: 20, x2: 940, y2: 50 },
      { text: "П'ятниця", confidence: 0.97, x1: 980, y1: 20, x2: 1150, y2: 50 },
      { text: '1 пара', confidence: 0.98, x1: 20, y1: 110, x2: 100, y2: 145 },
      { text: '2 пара', confidence: 0.98, x1: 20, y1: 230, x2: 100, y2: 265 },
      { text: '| Вища мaт. | Лекція ауд. 305 Іванов І. І.', confidence: 0.94, x1: 135, y1: 80, x2: 315, y2: 112 },
      { text: 'Бaзи дaних Лаб. ауд. 210 Коваль О. М.', confidence: 0.93, x1: 135, y1: 148, x2: 315, y2: 180 },
      { text: 'ООП Лекція ауд. 412а Петренко С. В.', confidence: 0.96, x1: 345, y1: 105, x2: 525, y2: 145 },
      { text: 'Англійська мова Практика Онлайн', confidence: 0.97, x1: 555, y1: 225, x2: 735, y2: 265 },
      { text: 'Мaшинне нaвчaння Лекція ауд. 401', confidence: 0.95, x1: 765, y1: 105, x2: 945, y2: 145 },
      { text: 'Комп. мережі Лаб. каб. 204', confidence: 0.91, x1: 765, y1: 225, x2: 945, y2: 265 },
      { text: 'Фізкультура Практика Спортзал', confidence: 0.96, x1: 975, y1: 225, x2: 1155, y2: 265 },
    ],
  },
  ipz32: {
    label: 'Зразок ІПЗ-32 (фото з дошки)',
    filename: 'ipz32-board.jpg',
    boxes: [
      { text: 'Понеділок', confidence: 0.96, x1: 140, y1: 20, x2: 310, y2: 50 },
      { text: 'Середа', confidence: 0.95, x1: 360, y1: 20, x2: 530, y2: 50 },
      { text: "П'ятниця", confidence: 0.97, x1: 580, y1: 20, x2: 750, y2: 50 },
      { text: '1 пара', confidence: 0.98, x1: 20, y1: 100, x2: 100, y2: 135 },
      { text: '2 пара', confidence: 0.97, x1: 20, y1: 215, x2: 100, y2: 250 },
      { text: 'Веб-прогрaмувaння Лекція Zoom', confidence: 0.91, x1: 135, y1: 95, x2: 315, y2: 135 },
      { text: 'БД Лаб. ауд. 305-а', confidence: 0.89, x1: 355, y1: 95, x2: 535, y2: 135 },
      { text: 'ШІ Практика ауд. 402', confidence: 0.93, x1: 575, y1: 210, x2: 755, y2: 250 },
    ],
  },
};

export function UploadScheduleModal({ isOpen, onClose, onParsedReady }: UploadScheduleModalProps) {
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  async function processFile(file: File) {
    const lower = file.name.toLowerCase();
    if (!['.png', '.jpg', '.jpeg', '.webp', '.pdf'].some((ext) => lower.endsWith(ext))) {
      setError('Підтримуються лише формати PNG, JPG, JPEG, WEBP або PDF.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/ml/parse-schedule-image', {
        method: 'POST',
        body: formData,
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || 'Не вдалося розпізнати файл.');
        return;
      }
      onParsedReady(data.events || [], data.filename || file.name, data.warnings || []);
    } catch {
      setError('Не вдалося обробити файл. Спробуйте ще раз.');
    } finally {
      setLoading(false);
    }
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  }

  function handleRunSample(presetKey: string) {
    const preset = SAMPLE_PRESETS[presetKey];
    if (!preset) return;
    const items = reconstructGridFromBoxes(preset.boxes).map((item, idx) => ({
      ...item,
      id: `sample-${presetKey}-${Date.now()}-${idx}`,
    }));
    onParsedReady(items, preset.filename, []);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="upload-modal-title" className="text-lg font-semibold text-slate-900">
              Завантаження розкладу (Фото або PDF)
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Перетягніть файл у зону нижче. Після розпізнавання ви зможете перевірити й відредагувати пари.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити вікно завантаження"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`mt-5 flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
            dragging ? 'border-slate-900 bg-slate-100' : 'border-slate-300 bg-slate-50'
          }`}
        >
          <FileUp className="h-8 w-8 text-slate-500" />
          <p className="mt-3 text-sm font-medium text-slate-900">
            {loading ? 'Розпізнаємо розклад із файлу...' : 'Перетягніть фото або PDF сюди'}
          </p>
          <p className="mt-1 text-xs text-slate-500">PNG, JPG, WEBP або PDF до 15 МБ</p>

          <label className="mt-4 inline-flex cursor-pointer items-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800">
            <span>Обрати файл</span>
            <input
              type="file"
              accept=".png,.jpg,.jpeg,.webp,.pdf"
              disabled={loading}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void processFile(file);
              }}
              className="sr-only"
            />
          </label>
        </div>

        {error && <p className="mt-3 text-sm font-medium text-red-600">{error}</p>}

        <div className="mt-5 border-t border-slate-200 pt-4">
          <p className="text-xs font-medium text-slate-500">Або перевірити на готовому зразку розкладу:</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {Object.entries(SAMPLE_PRESETS).map(([key, preset]) => (
              <button
                key={key}
                type="button"
                disabled={loading}
                onClick={() => handleRunSample(key)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
