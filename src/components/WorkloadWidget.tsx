import { DAYS_OF_WEEK, WorkloadSummary } from '../mlEngine';

interface WorkloadWidgetProps {
  workload: WorkloadSummary;
  onOpenFullAnalytics: () => void;
}

const RISK_COPY: Record<WorkloadSummary['riskLevel'], { label: string; color: string }> = {
  low: { label: 'Низький ризик', color: 'text-emerald-700' },
  moderate: { label: 'Помірний рівень', color: 'text-amber-700' },
  high: { label: 'Високий ризик', color: 'text-orange-700' },
  critical: { label: 'Критичний рівень', color: 'text-red-700' },
};

const SHORT_DAYS: Record<string, string> = {
  Понеділок: 'Пн',
  Вівторок: 'Вт',
  Середа: 'Ср',
  Четвер: 'Чт',
  "П'ятниця": 'Пт',
  Субота: 'Сб',
  Неділя: 'Нд',
};

export function WorkloadWidget({ workload, onOpenFullAnalytics }: WorkloadWidgetProps) {
  const maxDay = Math.max(...Object.values(workload.dailyHours), 6);
  const risk = RISK_COPY[workload.riskLevel];

  return (
    <section
      aria-label="Огляд тижневого навантаження"
      className="rounded-lg border border-slate-200 bg-white p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Тижневе навантаження</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Навчальних годин: <span className="font-mono tabular-nums font-medium text-slate-700">{workload.studyHours}</span> · Піковий день: <span className="font-medium text-slate-700">{workload.peakDay || '—'}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenFullAnalytics}
          className="text-xs font-medium text-slate-700 underline underline-offset-4 hover:text-slate-900 whitespace-nowrap"
        >
          Докладніше
        </button>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-[220px_1fr]">
        <div className="flex items-baseline justify-between gap-4 border-b border-slate-100 pb-3 md:flex-col md:border-b-0 md:border-r md:pb-0 md:pr-5">
          <div>
            <p className="text-xs text-slate-500">Завантаженість / Втома</p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
              {workload.workloadScore} <span className="text-sm font-normal text-slate-400">/</span>{' '}
              <span className={risk.color}>{workload.burnoutScore}</span>
            </p>
          </div>
          <p className={`text-xs font-medium ${risk.color}`}>{risk.label}</p>
        </div>

        <div className="grid grid-cols-7 items-end gap-2">
          {DAYS_OF_WEEK.map((day) => {
            const hours = workload.dailyHours[day] ?? 0;
            const heightPct = Math.max(8, Math.round((hours / maxDay) * 100));
            return (
              <div key={day} className="flex flex-col items-center gap-1.5">
                <span className="font-mono text-[11px] tabular-nums text-slate-500">
                  {hours > 0 ? `${hours.toFixed(1)}` : '0'}
                </span>
                <div className="flex h-12 w-full items-end justify-center rounded bg-slate-100 px-1.5">
                  <div
                    className="w-full rounded-t bg-slate-900 transition-all"
                    style={{ height: `${hours > 0 ? heightPct : 0}%` }}
                  />
                </div>
                <span className="text-[11px] font-medium text-slate-600">{SHORT_DAYS[day]}</span>
              </div>
            );
          })}
        </div>
      </div>

      {workload.recommendations[0] && (
        <p className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-600">
          {workload.recommendations[0]}
        </p>
      )}
    </section>
  );
}
