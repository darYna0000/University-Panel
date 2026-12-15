from typing import Literal
from pydantic import BaseModel, Field


class WorkloadEventInput(BaseModel):
    title: str
    day: str = Field(examples=["Понеділок"])
    category: Literal["Навчання", "Дедлайн", "Особисте", "Спорт"] = "Навчання"
    duration_hours: float = Field(default=1.5, gt=0, le=24)
    start_hour: float | None = Field(default=None, ge=0, le=24)
    priority: Literal["high", "medium", "low"] = "medium"


class WorkloadRequest(BaseModel):
    events: list[WorkloadEventInput]
    target_weekly_hours: float = Field(default=35.0, gt=0, le=100)


class WorkloadResponse(BaseModel):
    total_hours: float
    study_hours: float
    deadline_count: int
    back_to_back_streaks: int
    peak_day: str | None = None
    peak_day_hours: float
    daily_hours: dict[str, float]
    hours_by_category: dict[str, float]
    workload_score: int = Field(ge=0, le=100)
    burnout_score: int = Field(ge=0, le=100)
    risk_level: Literal["low", "moderate", "high", "critical"]
    recommendations: list[str]
