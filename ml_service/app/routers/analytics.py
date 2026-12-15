from fastapi import APIRouter

from app.schemas.analytics import WorkloadRequest, WorkloadResponse
from app.services.workload_service import analyze_weekly_workload

router = APIRouter(prefix="/api/ml/analytics", tags=["Workload Analytics"])


@router.post(
    "/workload",
    response_model=WorkloadResponse,
    summary="Оцінити тижневе навантаження та ризик вигорання",
)
def evaluate_workload(payload: WorkloadRequest) -> WorkloadResponse:
    raw_events = [event.model_dump() for event in payload.events]
    result = analyze_weekly_workload(raw_events, payload.target_weekly_hours)
    return WorkloadResponse(**result)
