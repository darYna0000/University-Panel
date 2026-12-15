from fastapi import APIRouter, File, HTTPException, UploadFile

from app.config import settings
from app.schemas.schedule import ParseScheduleResponse, ScheduleEvent
from app.services.grid_reconstructor import reconstruct_schedule_grid
from app.services.ocr_service import OCRService

router = APIRouter(prefix="/api/ml", tags=["Schedule CV"])

ALLOWED_EXTENSIONS = (".png", ".jpg", ".jpeg", ".webp", ".pdf")
ocr_service = OCRService()


@router.post(
    "/parse-schedule-image",
    response_model=ParseScheduleResponse,
    summary="Розпізнати фото або PDF університетського розкладу",
)
async def parse_schedule_image(file: UploadFile = File(...)) -> ParseScheduleResponse:
    filename = file.filename or "schedule.png"
    if not filename.lower().endswith(ALLOWED_EXTENSIONS):
        raise HTTPException(
            status_code=400,
            detail="Підтримуються лише файли PNG, JPG, JPEG, WEBP або PDF.",
        )

    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(status_code=400, detail="Переданий файл порожній.")
    if len(file_bytes) > settings.max_upload_bytes:
        raise HTTPException(status_code=413, detail="Розмір файлу перевищує допустимий ліміт.")

    boxes, pages_processed = ocr_service.extract_boxes(file_bytes, filename)
    reconstructed = reconstruct_schedule_grid(boxes)

    warnings: list[str] = []
    if not boxes:
        warnings.append("Текст на зображенні не знайдено.")
    elif not reconstructed:
        warnings.append("Не вдалося визначити заголовки днів тижня або номерів пар у таблиці.")

    events = [
        ScheduleEvent(
            day=item.day,
            pair_number=item.pair_number,
            time_range=item.time_range,
            week_type=item.week_type,
            subject=item.subject,
            lesson_type=item.lesson_type,
            room=item.room,
            teacher=item.teacher,
            raw_text=item.raw_text,
            confidence=item.confidence,
        )
        for item in reconstructed
    ]

    return ParseScheduleResponse(
        filename=filename,
        pages_processed=pages_processed,
        total_events=len(events),
        warnings=warnings,
        events=events,
    )
