import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

try:
    from fastapi.testclient import TestClient
    from app.main import app
    from app.routers import schedule as schedule_router
    from app.services.ocr_service import RawOCRBox

    HAS_FASTAPI = True
except ImportError:
    HAS_FASTAPI = False


@unittest.skipUnless(HAS_FASTAPI, "FastAPI is not installed in this Python runtime")
class TestMLEndpoints(unittest.TestCase):
    def setUp(self) -> None:
        self.client = TestClient(app)

    def test_health(self) -> None:
        response = self.client.get("/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok"})

    def test_parse_schedule_image_endpoint(self) -> None:
        original_extract = schedule_router.ocr_service.extract_boxes

        def fake_extract(_bytes: bytes, _name: str):
            return [
                RawOCRBox("Понеділок", 0.99, 150, 20, 300, 50),
                RawOCRBox("1", 0.98, 20, 90, 60, 120),
                RawOCRBox("Бази даних Лекція ауд. 305", 0.95, 140, 85, 310, 125),
            ], 1

        schedule_router.ocr_service.extract_boxes = fake_extract
        try:
            response = self.client.post(
                "/api/ml/parse-schedule-image",
                files={"file": ("schedule.png", b"fake-image-bytes", "image/png")},
            )
            self.assertEqual(response.status_code, 200)
            data = response.json()
            self.assertEqual(data["total_events"], 1)
            self.assertEqual(data["events"][0]["subject"], "Бази даних")
            self.assertEqual(data["events"][0]["room"], "ауд. 305")
        finally:
            schedule_router.ocr_service.extract_boxes = original_extract

    def test_parse_schedule_image_rejects_bad_extension(self) -> None:
        response = self.client.post(
            "/api/ml/parse-schedule-image",
            files={"file": ("notes.txt", b"hello", "text/plain")},
        )
        self.assertEqual(response.status_code, 400)

    def test_parse_text_event_endpoint(self) -> None:
        response = self.client.post(
            "/api/ml/parse-text-event",
            json={
                "text": "Завтра о 14:30 дедлайн здачі лабораторної з баз даних в ауд. 305",
                "reference_date": "2026-12-15",
            },
        )
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data["category"], "Дедлайн")
        self.assertEqual(data["priority"], "high")
        self.assertEqual(data["entities"]["date"], "2026-12-16")
        self.assertEqual(data["entities"]["time"], "14:30")
        self.assertEqual(data["entities"]["room"], "ауд. 305")

    def test_vector_search_endpoints(self) -> None:
        index_resp = self.client.post(
            "/api/ml/search/index",
            json={
                "replace": True,
                "documents": [
                    {
                        "id": "doc-1",
                        "doc_type": "schedule",
                        "title": "Машинне навчання",
                        "content": "Лекція про нейронні мережі в ауд. 401",
                        "metadata": {"day": "Четвер"},
                    },
                    {
                        "id": "doc-2",
                        "doc_type": "note",
                        "title": "Басейн",
                        "content": "Тренування з плавання",
                        "metadata": {"day": "П'ятниця"},
                    },
                ],
            },
        )
        self.assertEqual(index_resp.status_code, 200)
        self.assertEqual(index_resp.json()["total_documents"], 2)

        query_resp = self.client.post(
            "/api/ml/search/query",
            json={"query": "нейронні мережі навчання", "top_k": 1},
        )
        self.assertEqual(query_resp.status_code, 200)
        results = query_resp.json()["results"]
        self.assertEqual(len(results), 1)
        self.assertEqual(results[0]["id"], "doc-1")

    def test_workload_endpoint(self) -> None:
        response = self.client.post(
            "/api/ml/analytics/workload",
            json={
                "target_weekly_hours": 30.0,
                "events": [
                    {
                        "title": "Вища математика",
                        "day": "Понеділок",
                        "category": "Навчання",
                        "duration_hours": 3.0,
                        "start_hour": 8.5,
                        "priority": "medium",
                    }
                ],
            },
        )
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data["total_hours"], 3.0)
        self.assertEqual(data["risk_level"], "low")


if __name__ == "__main__":
    unittest.main()
