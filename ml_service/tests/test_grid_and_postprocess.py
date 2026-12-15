import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.services.grid_reconstructor import reconstruct_schedule_grid
from app.services.ocr_service import RawOCRBox
from app.services.text_postprocessor import fix_ocr_text, normalize_room, normalize_subject


class TestTextPostprocessor(unittest.TestCase):
    def test_fix_cyrillic_homoglyphs_and_noise(self) -> None:
        raw = "| Вища мaтемaтикa | ауд. 305 |"
        fixed = fix_ocr_text(raw)
        self.assertEqual(fixed, "Вища математика ауд. 305")

    def test_normalize_room(self) -> None:
        self.assertEqual(normalize_room("каб.305-а"), "ауд. 305а")
        self.assertEqual(normalize_room("аудиторія 412а"), "ауд. 412а")
        self.assertEqual(normalize_room("Zoom посилання"), "Онлайн")

    def test_normalize_subject(self) -> None:
        self.assertEqual(normalize_subject("вища мат."), "Вища математика")
        self.assertEqual(normalize_subject("ооп"), "Об'єктно-орієнтоване програмування")
        self.assertEqual(normalize_subject("бд"), "Бази даних")


class TestGridReconstructor(unittest.TestCase):
    def test_reconstruct_grid_with_numerator_and_denominator(self) -> None:
        boxes = [
            RawOCRBox("Понеділок", 0.99, 150, 20, 310, 50),
            RawOCRBox("Вівторок", 0.99, 380, 20, 540, 50),
            RawOCRBox("1 пара", 0.98, 20, 115, 90, 145),
            RawOCRBox("2 пара", 0.98, 20, 210, 90, 240),
            RawOCRBox("Вища мат. Лекція ауд. 305 Іванов І. І.", 0.95, 140, 80, 320, 110),
            RawOCRBox("Бази даних Лаб. ауд. 210", 0.94, 140, 155, 320, 180),
            RawOCRBox("ООП Практика Онлайн", 0.96, 370, 205, 550, 245),
        ]

        events = reconstruct_schedule_grid(boxes)
        self.assertEqual(len(events), 3)

        first = events[0]
        self.assertEqual(first.day, "Понеділок")
        self.assertEqual(first.pair_number, 1)
        self.assertEqual(first.week_type, "numerator")
        self.assertEqual(first.subject, "Вища математика")
        self.assertEqual(first.lesson_type, "Лекція")
        self.assertEqual(first.room, "ауд. 305")
        self.assertEqual(first.teacher, "Іванов І. І.")

        second = events[1]
        self.assertEqual(second.day, "Понеділок")
        self.assertEqual(second.pair_number, 1)
        self.assertEqual(second.week_type, "denominator")
        self.assertEqual(second.subject, "Бази даних")
        self.assertEqual(second.lesson_type, "Лабораторна")
        self.assertEqual(second.room, "ауд. 210")

        third = events[2]
        self.assertEqual(third.day, "Вівторок")
        self.assertEqual(third.pair_number, 2)
        self.assertEqual(third.week_type, "both")
        self.assertEqual(third.subject, "Об'єктно-орієнтоване програмування")
        self.assertEqual(third.room, "Онлайн")


if __name__ == "__main__":
    unittest.main()
