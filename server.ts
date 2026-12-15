import path from 'node:path';
import express from 'express';
import multer from 'multer';
import { ScheduleDatabase } from './server/db.ts';
import type { PersistedEvent } from './server/db.ts';
import { generateIcsCalendar } from './server/icsExporter.ts';
import { MLServiceClient } from './server/mlClient.ts';
import { ReminderScheduler } from './server/reminderScheduler.ts';

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const database = new ScheduleDatabase();
database.seedIfEmpty();

const mlClient = new MLServiceClient();
const reminderScheduler = new ReminderScheduler(database, 60_000);
reminderScheduler.start();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
});

const app = express();
app.use(express.json({ limit: '4mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.get('/api/schedule/events', (_req, res) => {
  res.json({ events: database.listEvents() });
});

app.post('/api/schedule/events', (req, res) => {
  const body = req.body as Partial<PersistedEvent> | undefined;
  if (!body || !body.subject || !body.day) {
    res.status(400).json({ error: 'Потрібно передати назву предмета та день тижня.' });
    return;
  }

  const saved = database.bulkSaveEvents([
    {
      id: body.id || `ev-${Date.now()}`,
      day: body.day,
      pairNumber: Number(body.pairNumber || 1),
      timeRange: body.timeRange || '08:30 - 09:50',
      weekType: body.weekType || 'both',
      subject: body.subject,
      lessonType: body.lessonType || 'Лекція',
      room: body.room || '',
      teacher: body.teacher || '',
      category: body.category || 'Навчання',
      priority: body.priority || 'medium',
      durationHours: Number(body.durationHours || 1.5),
      startHour: Number(body.startHour || 8.5),
      confidence: Number(body.confidence || 0.95),
      eventDate: body.eventDate ?? null,
    },
  ]);

  reminderScheduler.runOnce();
  res.status(201).json({ event: saved[0] });
});

app.post('/api/schedule/events/bulk', (req, res) => {
  const body = req.body as { events?: PersistedEvent[]; replaceExisting?: boolean } | undefined;
  const events = body?.events;
  if (!Array.isArray(events) || events.length === 0) {
    res.status(400).json({ error: 'Передайте непорожній список подій для збереження.' });
    return;
  }

  for (const item of events) {
    if (!item.subject || !item.day) {
      res.status(400).json({ error: 'Кожна подія повинна містити subject та day.' });
      return;
    }
  }

  const saved = database.bulkSaveEvents(events, Boolean(body?.replaceExisting));
  reminderScheduler.runOnce();
  res.status(201).json({ savedCount: saved.length, events: saved });
});

app.delete('/api/schedule/events/:id', (req, res) => {
  const deleted = database.deleteEvent(req.params.id);
  if (!deleted) {
    res.status(404).json({ error: 'Подію не знайдено.' });
    return;
  }
  res.json({ deleted: true });
});

app.get('/api/schedule/export.ics', (_req, res) => {
  const events = database.listEvents();
  const icsContent = generateIcsCalendar(events);
  res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="university-schedule.ics"');
  res.send(icsContent);
});

app.get('/api/notes', (_req, res) => {
  res.json({ notes: database.listNotes() });
});

app.post('/api/notes', (req, res) => {
  const body = req.body as { title?: string; content?: string; day?: string } | undefined;
  if (!body?.title || !body?.content) {
    res.status(400).json({ error: 'Потрібно заповнити заголовок і текст нотатки.' });
    return;
  }
  const note = database.saveNote({
    id: `note-${Date.now()}`,
    docType: 'note',
    title: body.title.trim(),
    content: body.content.trim(),
    day: body.day,
  });
  res.status(201).json({ note });
});

app.get('/api/notifications', (_req, res) => {
  const notifications = database.listNotifications();
  const unreadCount = notifications.filter((item) => !item.isRead).length;
  res.json({ unreadCount, notifications });
});

app.post('/api/notifications/scan', (_req, res) => {
  const notifications = reminderScheduler.runOnce();
  const unreadCount = notifications.filter((item) => !item.isRead).length;
  res.json({ unreadCount, notifications });
});

app.post('/api/notifications/read-all', (_req, res) => {
  database.markAllNotificationsRead();
  res.json({ ok: true });
});

app.post('/api/ml/parse-schedule-image', upload.single('file'), async (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'Файл не передано.' });
    return;
  }
  const filename = req.file.originalname || 'schedule.png';
  const lower = filename.toLowerCase();
  if (!['.png', '.jpg', '.jpeg', '.webp', '.pdf'].some((ext) => lower.endsWith(ext))) {
    res.status(400).json({ error: 'Підтримуються лише PNG, JPG, JPEG, WEBP або PDF.' });
    return;
  }

  const result = await mlClient.parseScheduleImage(req.file.buffer, filename, req.file.mimetype);
  res.json(result);
});

app.post('/api/ml/parse-text-event', async (req, res) => {
  const body = req.body as { text?: string; reference_date?: string } | undefined;
  if (!body?.text || body.text.trim().length < 2) {
    res.status(400).json({ error: 'Текст події занадто короткий.' });
    return;
  }
  const parsed = await mlClient.parseTextEvent(body.text, body.reference_date);
  res.json(parsed);
});

app.post('/api/ml/search/query', async (req, res) => {
  const body = req.body as { query?: string; docType?: 'all' | 'schedule' | 'note'; topK?: number } | undefined;
  if (!body?.query) {
    res.json({ results: [] });
    return;
  }
  const events = database.listEvents();
  const notes = database.listNotes();
  const docs = [
    ...events.map((item) => ({
      id: item.id,
      docType: 'schedule' as const,
      title: `${item.subject} (${item.lessonType})`,
      content: `${item.day}, ${item.timeRange}, ${item.room || 'аудиторія не вказана'} ${item.teacher}`.trim(),
      day: item.day,
    })),
    ...notes,
  ];
  const results = await mlClient.querySemanticSearch(docs, body.query, body.docType || 'all', body.topK || 8);
  res.json({ results });
});

app.post('/api/ml/analytics/workload', async (req, res) => {
  const body = req.body as { targetWeeklyHours?: number; events?: PersistedEvent[] } | undefined;
  const items = Array.isArray(body?.events) ? body.events : database.listEvents();
  const summary = await mlClient.evaluateWorkload(items, Number(body?.targetWeeklyHours || 30));
  res.json(summary);
});

async function startServer() {
  if (!IS_PROD) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
