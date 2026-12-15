from typing import Literal
from pydantic import BaseModel, Field


class ParseTextEventRequest(BaseModel):
    text: str = Field(
        min_length=2,
        examples=["Завтра о 14:30 лабораторна з баз даних в ауд. 305"],
    )
    reference_date: str | None = Field(
        default=None,
        examples=["2026-12-15"],
    )


class ExtractedEntities(BaseModel):
    date: str | None = None
    time: str | None = None
    end_time: str | None = None
    subject: str | None = None
    room: str | None = None
    event_type: str | None = None


class ParseTextEventResponse(BaseModel):
    title: str
    category: Literal["Навчання", "Дедлайн", "Особисте", "Спорт"]
    priority: Literal["high", "medium", "low"]
    category_confidence: float = Field(ge=0.0, le=1.0)
    entities: ExtractedEntities
