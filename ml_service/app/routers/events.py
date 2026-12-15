from fastapi import APIRouter

from app.schemas.events import ExtractedEntities, ParseTextEventRequest, ParseTextEventResponse
from app.services.classifier_service import EventClassifierService
from app.services.ner_service import extract_entities

router = APIRouter(prefix="/api/ml", tags=["Events NLP"])

classifier_service = EventClassifierService()


@router.post(
    "/parse-text-event",
    response_model=ParseTextEventResponse,
    summary="Створити структуровану подію з природного тексту",
)
def parse_text_event(payload: ParseTextEventRequest) -> ParseTextEventResponse:
    ner = extract_entities(payload.text, payload.reference_date)
    category, priority, confidence = classifier_service.classify(payload.text, ner.event_type)

    return ParseTextEventResponse(
        title=ner.clean_title,
        category=category,
        priority=priority,
        category_confidence=confidence,
        entities=ExtractedEntities(
            date=ner.date,
            time=ner.time,
            end_time=ner.end_time,
            subject=ner.subject,
            room=ner.room,
            event_type=ner.event_type,
        ),
    )
