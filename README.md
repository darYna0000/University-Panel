# University Schedule Assistant

University Schedule Assistant is a full-stack web application designed for students to organize university timetables, capture classes and deadlines in everyday language, search across lessons and study notes by meaning, export schedules to external calendars, receive timely reminders, and track weekly workload and fatigue risk.

## How the Application Works

When a student opens the web application, the browser loads an interactive workspace built around four main workflows:

1. **Schedule Management and File Import**
   The main screen displays the weekly schedule grouped by days, class periods, alternating weeks (numerator and denominator), classrooms, and instructors. Students can upload a photo, screenshot, or PDF document of a university timetable using a drag-and-drop window. The system converts document pages into images, detects text blocks along with their positions on the page, reconstructs the table grid into days and class periods, cleans up common scanning mistakes and subject abbreviations, and opens an interactive review table where the student can verify or edit every recognized class before saving the entire batch to the schedule.

2. **Quick Event Entry from Everyday Text**
   At the top of the workspace (and in a dedicated creation tab), students can type a natural phrase such as a reminder about tomorrow's deadline, a lecture in a specific classroom, or an evening workout. As the student types, the system highlights the detected date, time, subject, location, event type, category (Study, Deadline, Personal, or Sports), and priority level before saving the event directly into the weekly schedule.

3. **Meaning-Based Search and Study Notes**
   The search section lets students look up both saved classes and personal study notes. Instead of relying solely on exact keyword matching, the search engine converts queries, class entries, and notes into numerical meaning vectors so relevant matches still appear even when words are phrased differently or inflected.

4. **Weekly Workload Analysis, Reminders, and Calendar Export**
   A summary widget on the main screen and a dedicated workload section evaluate how busy the student's week is. The calculation considers total study hours, the heaviest day of the week, active deadlines weighted by urgency, consecutive classes without breaks, and recovery time from sports activities. Based on these factors, it produces a workload score, a fatigue risk level, and practical balancing advice. In the background, a periodic reminder worker checks upcoming classes and deadlines to generate notifications, while a calendar exporter builds standard calendar files compatible with Google Calendar and Apple Calendar.

## Architecture and Technologies Used Where

### User Interface (Frontend)
- **React and TypeScript**: Power all interactive screens, including the top quick-entry bar, the drag-and-drop upload modal, the editable import review table, the weekly workload widget, the search workspace, and the notifications drawer.
- **Vite**: Serves the frontend during development and bundles the interface assets for production.
- **Tailwind CSS**: Provides the visual layout, responsive grid, typography, spacing, and accessible interactive states across desktop and mobile screens.
- **Lucide Icons**: Supplies clean vector icons for navigation, file uploads, calendar export, notifications, and deletion actions.

### Web Server and Data Persistence (Backend)
- **Node.js and Express**: Run the main web server, host the built frontend, handle file uploads, expose application endpoints for schedules, notes, and notifications, and proxy smart-processing requests.
- **Multer**: Processes multipart file uploads (images and PDF documents) safely in memory before passing them to the recognition pipeline.
- **SQLite (via Node's built-in SQLite module)**: Persists saved classes, student notes, and generated reminders on disk using transactional batch saves so imported schedules are stored atomically without partial writes.
- **Background Reminder Scheduler**: Runs periodically on the server to scan saved classes and deadlines and create deduplicated upcoming notifications.
- **iCalendar Exporter**: Formats weekly recurring lessons (including alternating numerator and denominator weeks) and deadlines with built-in alarms into standard calendar files for Google Calendar and Apple Calendar.
- **Automatic Local Processing Fallback**: Mirrors the text parsing, grid reconstruction, search, and workload logic directly on the server and client in TypeScript so the application remains fully responsive even if the separate Python intelligence service is offline.

### Intelligence and Document Processing Service (Python Microservice)
- **FastAPI and Pydantic**: Provide the Python web service, automatic interactive documentation, and strict validation for all incoming and outgoing data structures.
- **PaddleOCR, Pillow, and pypdfium2**: Handle optical character recognition and image preprocessing. PDF pages are rendered into high-resolution images, phone photos are auto-oriented, and text fragments are extracted together with their rectangular bounding-box coordinates.
- **Coordinate Grid Reconstruction and Text Post-Processing**: Analyze the horizontal and vertical positions of headers and cells to assign subjects, rooms, instructors, and alternating-week markers, while fixing mixed-alphabet recognition mistakes and expanding common subject abbreviations.
- **Dataset Preparation Pipeline**: Converts raw schedule photos and PDFs into standardized images, splits them into training and validation groups, and prepares annotation templates.
- **Custom Entity Extractor and Naive Bayes Text Classifier**: Extract dates, times, rooms, subjects, and event types from Ukrainian phrases and classify events into categories and priority levels.
- **Multilingual Sentence Transformers and Character-Trigram Embeddings**: Convert schedule items, notes, and search queries into normalized vectors and rank results by cosine similarity.
- **Workload and Fatigue Scoring Model**: Computes weekly study hours, consecutive class streaks, peak day intensity, and actionable recommendations.
- **Docker**: Packages the Python service with a multi-stage container build and non-root runtime user for consistent deployment.

### Testing
- **Node Built-in Test Runner and tsx**: Verify calendar file generation, database batch persistence, reminder deduplication, grid reconstruction, text parsing, search ranking, and workload scoring.
- **Python Unittest**: Verifies optical text cleanup, table grid reconstruction, entity extraction, text classification, vector search, workload calculations, and service endpoint validation.
