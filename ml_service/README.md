# Smart Processing Service for University Schedule

This service handles intelligent processing of class schedules, text notes, and weekly student workload. Below is a plain-language explanation of how it is organized and how each part works.

## Overall Structure

The service is divided into four clear layers:
- Entry point and configuration — launch the web server, expose interactive Swagger documentation, and hold core settings such as file size limits and class period times.
- Data schemas — define the exact shape of incoming requests and outgoing responses so data is always validated.
- Routers — receive requests from the web application and pass them to the right processing module.
- Services — contain the core logic for image recognition, text understanding, search, and workload analysis.

## How Photo and PDF Schedule Recognition Works

1. The user uploads a photo, screenshot, or PDF document containing a schedule table.
2. If the file is a PDF, each page is converted into a high-resolution image. If it is a phone photo, its orientation is corrected automatically.
3. PaddleOCR scans the image, finds every text fragment, and returns both the recognized text and the exact rectangle coordinates on the page.
4. The table grid reconstruction algorithm analyzes those coordinates: it looks for weekday names along the top (columns) and class period numbers or start times along the left (rows), placing every text fragment into its matching cell by center coordinates.
5. When two separate text blocks appear stacked vertically inside one cell with a vertical gap, the top block is assigned to the numerator week and the bottom block to the denominator week. Explicit numerator and denominator labels are also recognized.
6. The text cleanup module fixes common recognition mistakes (such as Latin characters appearing inside Cyrillic words or the digit zero replacing the letter o), expands abbreviated subject names, and standardizes room numbers.
7. A dedicated dataset preparation pipeline handles batches of twenty to thirty raw schedule photos or PDFs, converts them to consistent image sizes, splits them into training and validation sets, and creates annotation templates.

## How Creating Events from Plain Text Works

1. The user writes a phrase in everyday language about an assignment, deadline, lecture, or workout.
2. The entity extraction module identifies five key details from the sentence:
   - the date (both calendar dates and relative words like today, tomorrow, or next Friday);
   - start and end times;
   - the classroom or online format;
   - the event type (lecture, practice, lab, deadline, or workout);
   - the subject or task title.
3. A Naive Bayes text classifier assigns the event to one of four categories: Study, Deadline, Personal, or Sports.
4. A second classifier combined with urgency rules determines the priority level: high, medium, or low.

## How Meaning-Based Search Works

1. All schedule entries and study notes are stored in a vector search index.
2. Each entry is converted into a numerical meaning vector using a multilingual sentence transformer model when available, or a lightweight character-based vector fallback.
3. When a student enters a search query, the query is converted into a vector in the same way and compared by cosine similarity, finding relevant lessons and notes even when words are phrased differently.

## How Weekly Workload and Fatigue Risk Are Evaluated

1. The workload model examines all scheduled events for the week, including classes, deadlines, sports, and personal plans.
2. It calculates total hours, study hours, the busiest day, active deadlines weighted by priority, and back-to-back streaks of three or more classes without a break.
3. From these metrics, it computes two scores from zero to one hundred: overall workload and fatigue risk. Physical activity slightly reduces fatigue risk, while overloaded days and dense deadlines without breaks increase it.
4. Depending on the score, the service assigns a risk level (low, moderate, high, or critical) and returns practical suggestions for balancing the week.

## Testing and Container Packaging

A suite of unit tests verifies text cleanup, table grid reconstruction, entity extraction, classification, vector search, workload scoring, and endpoint validation.

For deployment, the service includes an optimized two-stage Docker container setup: the first stage builds dependencies, while the final stage keeps only a slim runtime with the required image-processing libraries and a non-root user.
