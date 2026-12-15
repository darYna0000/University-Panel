from typing import Literal
from pydantic import BaseModel, Field


class OCRBox(BaseModel):
    text: str
    confidence: float = Field(ge=0.0, le=1.0)
    x1: float
    y1: float
    x2: float
    y2: float
    page: int = 1


class ScheduleEvent(BaseModel):
    day: str
    pair_number: int = Field(ge=1, le=8)
    time_range: str
    week_type: Literal["both", "numerator", "denominator"] = "both"
    subject: str
    lesson_type: str = "Лекція"
    room: str = ""
    teacher: str = ""
    raw_text: str = ""
    confidence: float = Field(default=1.0, ge=0.0, le=1.0)


class ParseScheduleResponse(BaseModel):
    filename: str
    pages_processed: int
    total_events: int
    warnings: list[str] = Field(default_factory=list)
    events: list[ScheduleEvent]
