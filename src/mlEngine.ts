export type EventCategory = 'Навчання' | 'Дедлайн' | 'Особисте' | 'Спорт';
export type EventPriority = 'high' | 'medium' | 'low';
export type WeekType = 'both' | 'numerator' | 'denominator';

export interface OCRBoxInput {
  text: string;
  confidence: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface ScheduleItem {
  id: string;
  day: string;
  pairNumber: number;
  timeRange: string;
  weekType: WeekType;
  subject: string;
  lessonType: string;
  room: string;
  teacher: string;
  category: EventCategory;
  priority: EventPriority;
  durationHours: number;
  startHour: number;
  confidence: number;
}

export interface ParsedTextEvent {
  title: string;
  category: EventCategory;
  priority: EventPriority;
  categoryConfidence: number;
  entities: {
    date: string | null;
    time: string | null;
    endTime: string | null;
    subject: string | null;
    room: string | null;
    eventType: string | null;
  };
}

export interface SearchDoc {
  id: string;
  docType: 'schedule' | 'note';
  title: string;
  content: string;
  day?: string;
}

export interface SearchHit extends SearchDoc {
  score: number;
}

export interface WorkloadSummary {
  totalHours: number;
  studyHours: number;
  deadlineCount: number;
  backToBackStreaks: number;
  peakDay: string | null;
  peakDayHours: number;
  dailyHours: Record<string, number>;
  hoursByCategory: Record<EventCategory, number>;
  workloadScore: number;
  burnoutScore: number;
  riskLevel: 'low' | 'moderate' | 'high' | 'critical';
  recommendations: string[];
}

export const DAYS_OF_WEEK = [
  'Понеділок',
  'Вівторок',
  'Середа',
  'Четвер',
  "П'ятниця",
  'Субота',
  'Неділя',
] as const;

export const PAIR_TIMES: Record<number, { label: string; startHour: number }> = {
  1: { label: '08:30 - 09:50', startHour: 8.5 },
  2: { label: '10:05 - 11:25', startHour: 10.08 },
  3: { label: '11:40 - 13:00', startHour: 11.67 },
  4: { label: '13:15 - 14:35', startHour: 13.25 },
  5: { label: '14:50 - 16:10', startHour: 14.83 },
  6: { label: '16:25 - 17:45', startHour: 16.42 },
};

const LATIN_TO_CYR: Record<string, string> = {
  A: 'А',
  B: 'В',
  C: 'С',
  E: 'Е',
  H: 'Н',
  I: 'І',
  K: 'К',
  M: 'М',
  O: 'О',
  P: 'Р',
  T: 'Т',
  X: 'Х',
  a: 'а',
  c: 'с',
  e: 'е',
  i: 'і',
  o: 'о',
  p: 'р',
  x: 'х',
  y: 'у',
};

const SUBJECT_ALIASES: Record<string, string> = {
  'вища мат': 'Вища математика',
  'вища матем': 'Вища математика',
  'вища математика': 'Вища математика',
  ооп: "Об'єктно-орієнтоване програмування",
  'бази даних': 'Бази даних',
  бд: 'Бази даних',
  'алг та структ даних': 'Алгоритми та структури даних',
  'алгоритми та структури даних': 'Алгоритми та структури даних',
  'машинне навчання': 'Машинне навчання',
  'комп мережі': "Комп'ютерні мережі",
  'операційні системи': 'Операційні системи',
  'англійська мова': 'Англійська мова',
  фізкультура: 'Фізичне виховання',
};

const DAY_ALIASES: Record<string, string> = {
  понеділок: 'Понеділок',
  пн: 'Понеділок',
  вівторок: 'Вівторок',
  вт: 'Вівторок',
  середа: 'Середа',
  ср: 'Середа',
  четвер: 'Четвер',
  чт: 'Четвер',
  "п'ятниця": "П'ятниця",
  пятниця: "П'ятниця",
  пт: "П'ятниця",
  субота: 'Субота',
  сб: 'Субота',
};

export function fixOcrText(raw: string): string {
  const cleaned = raw.replace(/[|_~`]+/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned
    .split(' ')
    .map((word) => {
      if (/[А-Яа-яІіЇїЄєҐґ]/.test(word)) {
        return word
          .replace(/[ABCEHIKMOPTXaceiopxy]/g, (ch) => LATIN_TO_CYR[ch] ?? ch)
          .replace(/(?<=[А-Яа-яІіЇїЄєҐґ])0(?=[А-Яа-яІіЇїЄєҐґ])/g, 'о')
          .replace(/(?<=[А-Яа-яІіЇїЄєҐґ])3(?=[А-Яа-яІіЇїЄєҐґ])/g, 'з');
      }
      return word;
    })
    .join(' ');
}

export function normalizeRoom(raw: string): string {
  const cleaned = fixOcrText(raw);
  const lower = cleaned.toLowerCase();
  if (['онлайн', 'online', 'zoom', 'teams', 'meet', 'дистанц'].some((w) => lower.includes(w))) {
    return 'Онлайн';
  }
  if (lower.includes('спортзал')) {
    return 'Спортзал';
  }
  const match = lower.match(/(?:ауд\.?|аудиторія|каб\.?|а\.)?\s*(\d{2,4}(?:\s*-\s*[а-яіїєґa-z](?=$|\s|[.,])|[а-яіїєґa-z](?=$|\s|[.,]))?)/i);
  if (match?.[1]) {
    return `ауд. ${match[1].replace(/[\s-]+/g, '').toLowerCase()}`;
  }
  return cleaned;
}

export function normalizeSubject(raw: string): string {
  const cleaned = fixOcrText(raw)
    .replace(/\s*\.\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[ ,.;:-]+|[ ,.;:-]+$/g, '');
  if (!cleaned) return '';
  const key = cleaned.toLowerCase();
  if (SUBJECT_ALIASES[key]) return SUBJECT_ALIASES[key];
  for (const [alias, full] of Object.entries(SUBJECT_ALIASES)) {
    if (key.startsWith(alias) && alias.length >= 4) return full;
  }
  return cleaned[0].toUpperCase() + cleaned.slice(1);
}

export function reconstructGridFromBoxes(boxes: OCRBoxInput[]): ScheduleItem[] {
  const dayColumns: Array<{ day: string; cx: number }> = [];
  const pairRows: Array<{ pair: number; y1: number; y2: number }> = [];
  const headerIdx = new Set<number>();

  boxes.forEach((box, idx) => {
    const lower = fixOcrText(box.text).toLowerCase().replace(/^[ .:-]+|[ .:-]+$/g, '');
    if (DAY_ALIASES[lower]) {
      dayColumns.push({ day: DAY_ALIASES[lower], cx: (box.x1 + box.x2) / 2 });
      headerIdx.add(idx);
      return;
    }
    const pairMatch = lower.match(/^([1-6])\s*(?:пара|п\.?)?$/);
    if (pairMatch) {
      pairRows.push({ pair: Number(pairMatch[1]), y1: box.y1, y2: box.y2 });
      headerIdx.add(idx);
    }
  });

  if (dayColumns.length === 0 || pairRows.length === 0) return [];
  dayColumns.sort((a, b) => a.cx - b.cx);
  pairRows.sort((a, b) => a.y1 - b.y1);

  const colBounds = dayColumns.map((col, idx) => ({
    day: col.day,
    left: idx === 0 ? 0 : (dayColumns[idx - 1].cx + col.cx) / 2,
    right: idx === dayColumns.length - 1 ? Number.POSITIVE_INFINITY : (col.cx + dayColumns[idx + 1].cx) / 2,
  }));

  const rowBounds = pairRows.map((row, idx) => {
    const cy = (row.y1 + row.y2) / 2;
    const prevCy = idx === 0 ? 0 : (pairRows[idx - 1].y1 + pairRows[idx - 1].y2) / 2;
    const nextCy = idx === pairRows.length - 1 ? Number.POSITIVE_INFINITY : (pairRows[idx + 1].y1 + pairRows[idx + 1].y2) / 2;
    return {
      pair: row.pair,
      top: idx === 0 ? 0 : (prevCy + cy) / 2,
      bottom: idx === pairRows.length - 1 ? Number.POSITIVE_INFINITY : (cy + nextCy) / 2,
    };
  });

  const minHeaderY = Math.max(
    ...boxes
      .filter((_, idx) => headerIdx.has(idx))
      .filter((b) => Boolean(DAY_ALIASES[fixOcrText(b.text).toLowerCase().trim()]))
      .map((b) => b.y2),
    0,
  );

  const cells = new Map<string, OCRBoxInput[]>();
  boxes.forEach((box, idx) => {
    if (headerIdx.has(idx)) return;
    const cx = (box.x1 + box.x2) / 2;
    const cy = (box.y1 + box.y2) / 2;
    if (cy <= minHeaderY) return;
    const col = colBounds.find((c) => cx >= c.left && cx < c.right);
    const row = rowBounds.find((r) => cy >= r.top && cy < r.bottom);
    if (!col || !row) return;
    const key = `${col.day}__${row.pair}`;
    const list = cells.get(key) ?? [];
    list.push(box);
    cells.set(key, list);
  });

  const results: ScheduleItem[] = [];
  cells.forEach((cellBoxes, key) => {
    const [day, pairStr] = key.split('__');
    const pairNumber = Number(pairStr);
    const sorted = [...cellBoxes].sort((a, b) => a.y1 - b.y1 || a.x1 - b.x1);
    const blocks: OCRBoxInput[][] = [[sorted[0]]];
    for (let i = 1; i < sorted.length; i += 1) {
      const prevBottom = Math.max(...blocks[blocks.length - 1].map((b) => b.y2));
      if (sorted[i].y1 - prevBottom >= 18) {
        blocks.push([sorted[i]]);
      } else {
        blocks[blocks.length - 1].push(sorted[i]);
      }
    }

    blocks.slice(0, 2).forEach((block, blockIdx) => {
      const rawText = block.map((b) => b.text).join(' ');
      const cleaned = fixOcrText(rawText);
      const lower = cleaned.toLowerCase();
      let weekType: WeekType = 'both';
      if (lower.includes('чис') || lower.includes('1/2')) weekType = 'numerator';
      else if (lower.includes('знам') || lower.includes('2/2')) weekType = 'denominator';
      else if (blocks.length >= 2) weekType = blockIdx === 0 ? 'numerator' : 'denominator';

      const lessonType = lower.includes('лаб') ? 'Лабораторна' : lower.includes('практ') ? 'Практика' : 'Лекція';
      const roomMatch = cleaned.match(
        /(?:^|\s)((?:ауд\.?|аудиторія|каб\.?)\s*\d{2,4}(?:\s*-\s*[а-яіїєґa-z](?=$|\s|[.,])|[а-яіїєґa-z](?=$|\s|[.,]))?|онлайн|zoom|teams|meet|спортзал)(?=$|\s|[.,])/i,
      );
      const room = roomMatch ? normalizeRoom(roomMatch[1]) : '';
      let rest = roomMatch ? cleaned.replace(roomMatch[1], ' ') : cleaned;

      const teacherMatch = rest.match(/(?:доц\.?|проф\.?|ас\.?)?\s*[А-ЯІЇЄҐ][а-яіїєґ']+\s+[А-ЯІЇЄҐ]\.\s*[А-ЯІЇЄҐ]\./);
      const teacher = teacherMatch ? teacherMatch[0].trim() : '';
      if (teacherMatch) rest = rest.replace(teacherMatch[0], ' ');

      rest = rest.replace(/(?:^|\s)(лекція|лек\.?|практика|практ\.?|лабораторна|лаб\.?|чис\.?|знам\.?|1\/2|2\/2)(?=$|\s|[.,])/gi, ' ');
      const subject = normalizeSubject(rest) || cleaned;
      const pairInfo = PAIR_TIMES[pairNumber] ?? { label: '08:30 - 09:50', startHour: 8.5 };
      const confidence = block.reduce((acc, b) => acc + b.confidence, 0) / block.length;

      results.push({
        id: `${day}-${pairNumber}-${weekType}-${blockIdx}`,
        day,
        pairNumber,
        timeRange: pairInfo.label,
        weekType,
        subject,
        lessonType,
        room,
        teacher,
        category: subject.toLowerCase().includes('фізичне') ? 'Спорт' : 'Навчання',
        priority: 'medium',
        durationHours: 1.5,
        startHour: pairInfo.startHour,
        confidence: Number(confidence.toFixed(2)),
      });
    });
  });

  const dayOrder: Record<string, number> = {
    Понеділок: 1,
    Вівторок: 2,
    Середа: 3,
    Четвер: 4,
    "П'ятниця": 5,
    Субота: 6,
  };
  const weekOrder: Record<WeekType, number> = { both: 0, numerator: 1, denominator: 2 };
  return results.sort(
    (a, b) =>
      (dayOrder[a.day] ?? 99) - (dayOrder[b.day] ?? 99) ||
      a.pairNumber - b.pairNumber ||
      weekOrder[a.weekType] - weekOrder[b.weekType],
  );
}

export function parseTextEventLocal(text: string, referenceDate = '2026-12-15'): ParsedTextEvent {
  const base = new Date(`${referenceDate}T12:00:00`);
  let rest = text;
  let dateOut: string | null = null;

  const iso = rest.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (iso) {
    dateOut = iso[1];
    rest = rest.replace(iso[0], ' ');
  } else {
    const dmy = rest.match(/(?:^|\s)(\d{1,2})\.(\d{1,2})(?:\.(\d{2,4}))?(?=$|\s|[.,])/);
    if (dmy) {
      const day = Number(dmy[1]);
      const month = Number(dmy[2]);
      const year = dmy[3] ? (dmy[3].length === 2 ? 2000 + Number(dmy[3]) : Number(dmy[3])) : base.getFullYear();
      if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
        dateOut = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        rest = rest.replace(dmy[0], ' ');
      }
    }
  }

  if (!dateOut && /післязавтра/i.test(rest)) {
    const d = new Date(base);
    d.setDate(d.getDate() + 2);
    dateOut = d.toISOString().slice(0, 10);
    rest = rest.replace(/післязавтра/gi, ' ');
  } else if (!dateOut && /завтра/i.test(rest)) {
    const d = new Date(base);
    d.setDate(d.getDate() + 1);
    dateOut = d.toISOString().slice(0, 10);
    rest = rest.replace(/завтра/gi, ' ');
  } else if (!dateOut && /сьогодні/i.test(rest)) {
    dateOut = base.toISOString().slice(0, 10);
    rest = rest.replace(/сьогодні/gi, ' ');
  } else if (!dateOut) {
    const wdMap: Array<[RegExp, number]> = [
      [/(?:^|\s)(?:(?:у|в|на)\s+)?понеділ(?:ок|ка)(?=$|\s|[.,])/i, 1],
      [/(?:^|\s)(?:(?:у|в|на)\s+)?вівтор(?:ок|ка)(?=$|\s|[.,])/i, 2],
      [/(?:^|\s)(?:(?:у|в|на)\s+)?серед(?:а|у|и)(?=$|\s|[.,])/i, 3],
      [/(?:^|\s)(?:(?:у|в|на)\s+)?четвер(?:га)?(?=$|\s|[.,])/i, 4],
      [/(?:^|\s)(?:(?:у|в|на)\s+)?п'?ятниц(?:я|ю|і)(?=$|\s|[.,])/i, 5],
      [/(?:^|\s)(?:(?:у|в|на)\s+)?субот(?:а|у|и)(?=$|\s|[.,])/i, 6],
    ];
    for (const [pattern, targetJsDay] of wdMap) {
      const m = rest.match(pattern);
      if (m) {
        let diff = (targetJsDay - base.getDay() + 7) % 7;
        if (diff === 0) diff = 7;
        const d = new Date(base);
        d.setDate(d.getDate() + diff);
        dateOut = d.toISOString().slice(0, 10);
        rest = rest.replace(m[0], ' ');
        break;
      }
    }
  }

  let timeOut: string | null = null;
  let endTimeOut: string | null = null;
  const timeRange = rest.match(/(?:^|\s)(?:(?:з|від)\s+)?(\d{1,2}[:.]\d{2})\s*(?:-|до|—)\s*(\d{1,2}[:.]\d{2})(?=$|\s|[.,])/i);
  if (timeRange) {
    timeOut = timeRange[1].replace('.', ':').padStart(5, '0');
    endTimeOut = timeRange[2].replace('.', ':').padStart(5, '0');
    rest = rest.replace(timeRange[0], ' ');
  } else {
    const singleTime = rest.match(/(?:^|\s)(?:(?:о|об|на|до)\s+)?(\d{1,2})[:.](\d{2})(?=$|\s|[.,])/i);
    if (singleTime) {
      timeOut = `${singleTime[1].padStart(2, '0')}:${singleTime[2]}`;
      rest = rest.replace(singleTime[0], ' ');
    }
  }

  let roomOut: string | null = null;
  const roomMatch = rest.match(
    /(?:^|\s)(?:(?:в|у|на)\s+)?((?:ауд\.?|аудиторія|аудиторії|каб\.?)\s*\d{2,4}(?:\s*-\s*[а-яіїєґa-z](?=$|\s|[.,])|[а-яіїєґa-z](?=$|\s|[.,]))?|онлайн|zoom|teams|meet|спортзал|спортзалі)(?=$|\s|[.,])/i,
  );
  if (roomMatch) {
    roomOut = normalizeRoom(roomMatch[1]);
    rest = rest.replace(roomMatch[0], ' ');
  }

  const typeRules: Array<[RegExp, string]> = [
    [/(?:^|\s)(дедлайн|здача|здати)(?=$|\s|[.,])/i, 'Дедлайн'],
    [/(?:^|\s)(лабораторна|лабораторної|лабораторну|лаба|лабу)(?=$|\s|[.,])/i, 'Лабораторна'],
    [/(?:^|\s)(лекція|лекцію|лекції)(?=$|\s|[.,])/i, 'Лекція'],
    [/(?:^|\s)(практика|практику|семінар)(?=$|\s|[.,])/i, 'Практика'],
    [/(?:^|\s)(екзамен|іспит|модуль|залік)(?=$|\s|[.,])/i, 'Екзамен'],
    [/(?:^|\s)(тренування|пробіжка|басейн)(?=$|\s|[.,])/i, 'Тренування'],
    [/(?:^|\s)(зустріч|кава|лікар)(?=$|\s|[.,])/i, 'Особисте'],
  ];

  let eventTypeOut: string | null = null;
  for (const [pattern, label] of typeRules) {
    const m = rest.match(pattern);
    if (m) {
      eventTypeOut = label;
      rest = rest.replace(m[0], ' ');
      break;
    }
  }

  const subjectMatch = rest.match(/(?:^|\s)(?:з|по|із|зі)\s+([А-ЯІЇЄҐа-яіїєґA-Za-z0-9'\-\s]{3,45})/);
  let subjectOut: string | null = null;
  if (subjectMatch?.[1]) {
    subjectOut = normalizeSubject(subjectMatch[1]);
  } else {
    const leftover = rest
      .replace(/(?:^|\s)(треба|потрібно|маю|буде|до|на|в|у|з|по|і|та|терміново)(?=$|\s|[.,])/gi, ' ')
      .replace(/\s+/g, ' ')
      .replace(/^[ ,.;:-]+|[ ,.;:-]+$/g, '');
    if (leftover.length >= 3) {
      subjectOut = normalizeSubject(leftover);
    }
  }

  const lower = text.toLowerCase();
  let category: EventCategory = 'Навчання';
  let confidence = 0.88;
  if (eventTypeOut === 'Дедлайн' || /дедлайн|здати|здача|термін|курсов/.test(lower)) {
    category = 'Дедлайн';
    confidence = 0.94;
  } else if (eventTypeOut === 'Тренування' || /спорт|тренуван|зал|пробіжк|басейн|футбол/.test(lower)) {
    category = 'Спорт';
    confidence = 0.93;
  } else if (eventTypeOut === 'Особисте' || /друз|кава|лікар|покупк|дім/.test(lower)) {
    category = 'Особисте';
    confidence = 0.89;
  }

  let priority: EventPriority = 'medium';
  if (category === 'Дедлайн' || /терміново|екзамен|іспит|сьогодні|захист/.test(lower)) {
    priority = 'high';
  } else if (category === 'Особисте' || category === 'Спорт') {
    priority = 'low';
  }

  const title = eventTypeOut && subjectOut ? `${eventTypeOut}: ${subjectOut}` : subjectOut ?? eventTypeOut ?? text.trim();

  return {
    title,
    category,
    priority,
    categoryConfidence: confidence,
    entities: {
      date: dateOut,
      time: timeOut,
      endTime: endTimeOut,
      subject: subjectOut,
      room: roomOut,
      eventType: eventTypeOut,
    },
  };
}

function buildCharTrigramVector(text: string): Map<string, number> {
  const counts = new Map<string, number>();
  const cleaned = text.toLowerCase().replace(/[^a-zа-яіїєґ0-9\s]+/g, ' ');
  const words = cleaned.split(/\s+/).filter(Boolean);
  for (const word of words) {
    counts.set(`w:${word}`, (counts.get(`w:${word}`) ?? 0) + 1.6);
    const padded = `<${word}>`;
    for (let i = 0; i <= padded.length - 3; i += 1) {
      const gram = `c:${padded.slice(i, i + 3)}`;
      counts.set(gram, (counts.get(gram) ?? 0) + 1.0);
    }
  }
  return counts;
}

export function semanticSearchLocal(docs: SearchDoc[], query: string, docType: 'all' | 'schedule' | 'note' = 'all'): SearchHit[] {
  const qVec = buildCharTrigramVector(query);
  let qNorm = 0;
  qVec.forEach((v) => {
    qNorm += v * v;
  });
  qNorm = Math.sqrt(qNorm);

  return docs
    .filter((doc) => docType === 'all' || doc.docType === docType)
    .map((doc) => {
      const dVec = buildCharTrigramVector(`${doc.title} ${doc.content}`);
      let dot = 0;
      let dNorm = 0;
      dVec.forEach((v, k) => {
        dNorm += v * v;
        const qVal = qVec.get(k);
        if (qVal) dot += v * qVal;
      });
      dNorm = Math.sqrt(dNorm);
      const score = qNorm > 0 && dNorm > 0 ? dot / (qNorm * dNorm) : 0;
      return { ...doc, score: Number(score.toFixed(3)) };
    })
    .sort((a, b) => b.score - a.score);
}

export function evaluateWorkloadLocal(items: ScheduleItem[], targetWeeklyHours = 30): WorkloadSummary {
  const dailyHours: Record<string, number> = {};
  DAYS_OF_WEEK.forEach((d) => {
    dailyHours[d] = 0;
  });

  const hoursByCategory: Record<EventCategory, number> = {
    Навчання: 0,
    Дедлайн: 0,
    Особисте: 0,
    Спорт: 0,
  };

  let totalHours = 0;
  let deadlineCount = 0;
  let deadlineWeight = 0;

  items.forEach((item) => {
    totalHours += item.durationHours;
    if (dailyHours[item.day] !== undefined) {
      dailyHours[item.day] = Number((dailyHours[item.day] + item.durationHours).toFixed(2));
    }
    hoursByCategory[item.category] = Number((hoursByCategory[item.category] + item.durationHours).toFixed(2));
    if (item.category === 'Дедлайн') {
      deadlineCount += 1;
      deadlineWeight += item.priority === 'high' ? 1.5 : item.priority === 'medium' ? 1.0 : 0.6;
    }
  });

  const byDay = new Map<string, Array<{ start: number; end: number }>>();
  items.forEach((item) => {
    const list = byDay.get(item.day) ?? [];
    list.push({ start: item.startHour, end: item.startHour + item.durationHours });
    byDay.set(item.day, list);
  });

  let backToBackStreaks = 0;
  byDay.forEach((intervals) => {
    intervals.sort((a, b) => a.start - b.start);
    let consecutive = 1;
    for (let i = 1; i < intervals.length; i += 1) {
      if (intervals[i].start - intervals[i - 1].end <= 0.35) {
        consecutive += 1;
        if (consecutive === 3) backToBackStreaks += 1;
      } else {
        consecutive = 1;
      }
    }
  });

  const studyHours = Number((hoursByCategory.Навчання + hoursByCategory.Дедлайн).toFixed(2));
  const nonZero = Object.entries(dailyHours).filter(([, h]) => h > 0);
  const peakEntry = nonZero.sort((a, b) => b[1] - a[1])[0];
  const peakDay = peakEntry ? peakEntry[0] : null;
  const peakDayHours = peakEntry ? peakEntry[1] : 0;

  const hoursRatio = Math.min(studyHours / Math.max(targetWeeklyHours, 1), 1.4);
  const workloadScore = Math.round(Math.min(100, hoursRatio * 72 + deadlineWeight * 5));

  const sportRecovery = Math.min(hoursByCategory.Спорт * 3.5, 12);
  const overloadPenalty = Math.max(0, peakDayHours - 6) * 6;
  const streakPenalty = backToBackStreaks * 8;
  const deadlinePenalty = deadlineWeight * 7.5;
  const burnoutScore = Math.round(
    Math.min(100, Math.max(0, hoursRatio * 45 + overloadPenalty + streakPenalty + deadlinePenalty - sportRecovery)),
  );

  const riskLevel: WorkloadSummary['riskLevel'] =
    burnoutScore >= 75 ? 'critical' : burnoutScore >= 55 ? 'high' : burnoutScore >= 30 ? 'moderate' : 'low';

  const recommendations: string[] = [];
  if (peakDay && peakDayHours >= 6.0) {
    recommendations.push(`Розвантажте ${peakDay}: на цей день припадає ${peakDayHours} год занять, перенесіть частину задач на легший день.`);
  }
  if (backToBackStreaks > 0) {
    recommendations.push('У розкладі є серії з 3+ пар поспіль — заплануйте хоча б 20 хвилин перерви без екранів.');
  }
  if (deadlineCount >= 2) {
    recommendations.push('Розподіліть підготовку до дедлайнів на невеликі щоденні сесії по 45 хвилин.');
  }
  if (hoursByCategory.Спорт < 1.5 && studyHours > 10) {
    recommendations.push('Додайте щонайменше 1.5–2 години спорту або прогулянок для зниження ризику вигорання.');
  }
  if (recommendations.length === 0) {
    recommendations.push('Тижневе навантаження виглядає збалансованим. Підтримуйте поточний ритм.');
  }

  return {
    totalHours: Number(totalHours.toFixed(2)),
    studyHours,
    deadlineCount,
    backToBackStreaks,
    peakDay,
    peakDayHours: Number(peakDayHours.toFixed(2)),
    dailyHours,
    hoursByCategory,
    workloadScore,
    burnoutScore,
    riskLevel,
    recommendations,
  };
}
