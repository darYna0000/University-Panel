import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.services.workload_service import analyze_weekly_workload


class TestWorkloadService(unittest.TestCase):
    def test_balanced_week_has_low_burnout(self) -> None:
        events = [
            {"title": "Лекція", "day": "Понеділок", "category": "Навчання", "duration_hours": 1.5, "start_hour": 8.5, "priority": "medium"},
            {"title": "Практика", "day": "Середа", "category": "Навчання", "duration_hours": 1.5, "start_hour": 10.0, "priority": "medium"},
            {"title": "Спортзал", "day": "П'ятниця", "category": "Спорт", "duration_hours": 2.0, "start_hour": 18.0, "priority": "low"},
        ]
        result = analyze_weekly_workload(events)
        self.assertEqual(result["total_hours"], 5.0)
        self.assertEqual(result["risk_level"], "low")
        self.assertLess(result["burnout_score"], 30)

    def test_overloaded_week_with_streaks_and_deadlines(self) -> None:
        events = [
            {"title": "Пара 1", "day": "Понеділок", "category": "Навчання", "duration_hours": 1.5, "start_hour": 8.5, "priority": "medium"},
            {"title": "Пара 2", "day": "Понеділок", "category": "Навчання", "duration_hours": 1.5, "start_hour": 10.1, "priority": "medium"},
            {"title": "Пара 3", "day": "Понеділок", "category": "Навчання", "duration_hours": 1.5, "start_hour": 11.7, "priority": "medium"},
            {"title": "Пара 4", "day": "Понеділок", "category": "Навчання", "duration_hours": 3.0, "start_hour": 13.5, "priority": "medium"},
            {"title": "Дедлайн 1", "day": "Вівторок", "category": "Дедлайн", "duration_hours": 4.0, "priority": "high"},
            {"title": "Дедлайн 2", "day": "Середа", "category": "Дедлайн", "duration_hours": 4.0, "priority": "high"},
            {"title": "Дедлайн 3", "day": "Четвер", "category": "Дедлайн", "duration_hours": 4.0, "priority": "high"},
            {"title": "Підготовка", "day": "П'ятниця", "category": "Навчання", "duration_hours": 8.0, "priority": "high"},
        ]
        result = analyze_weekly_workload(events, target_weekly_hours=25.0)
        self.assertEqual(result["back_to_back_streaks"], 1)
        self.assertEqual(result["deadline_count"], 3)
        self.assertIn(result["risk_level"], ("high", "critical"))
        self.assertGreaterEqual(result["burnout_score"], 55)


if __name__ == "__main__":
    unittest.main()
