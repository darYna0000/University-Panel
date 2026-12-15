import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.services.classifier_service import EventClassifierService
from app.services.ner_service import extract_entities
from app.services.vector_search import VectorSearchService


class TestNERAndClassifier(unittest.TestCase):
    def setUp(self) -> None:
        self.classifier = EventClassifierService()

    def test_ner_extracts_all_entities(self) -> None:
        result = extract_entities(
            "Завтра о 14:30 лабораторна з баз даних в ауд. 305",
            reference_date="2026-12-15",
        )
        self.assertEqual(result.date, "2026-12-16")
        self.assertEqual(result.time, "14:30")
        self.assertEqual(result.room, "ауд. 305")
        self.assertEqual(result.event_type, "Лабораторна")
        self.assertEqual(result.subject, "Баз даних")

    def test_classifier_categories_and_priorities(self) -> None:
        cat1, prio1, _ = self.classifier.classify("Терміново здати курсову з баз даних, дедлайн завтра", "Дедлайн")
        self.assertEqual(cat1, "Дедлайн")
        self.assertEqual(prio1, "high")

        cat2, _, _ = self.classifier.classify("Тренування в спортзалі ввечері", "Тренування")
        self.assertEqual(cat2, "Спорт")

        cat3, _, _ = self.classifier.classify("Лекція з вищої математики", "Лекція")
        self.assertEqual(cat3, "Навчання")

        cat4, _, _ = self.classifier.classify("Зустріч з друзями на каву після пар")
        self.assertEqual(cat4, "Особисте")


class TestVectorSearch(unittest.TestCase):
    def test_semantic_search_ranking(self) -> None:
        search_service = VectorSearchService(use_transformer=False)
        search_service.index_documents(
            [
                {
                    "id": "1",
                    "doc_type": "schedule",
                    "title": "Бази даних — Лабораторна",
                    "content": "SQL запити, проєктування таблиць, ауд. 305",
                    "metadata": {"day": "Понеділок"},
                },
                {
                    "id": "2",
                    "doc_type": "note",
                    "title": "Нотатка по фізкультурі",
                    "content": "Взяти форму в спортзал на тренування",
                    "metadata": {"day": "Середа"},
                },
            ],
            replace=True,
        )

        results = search_service.search("лабораторна база даних", top_k=2)
        self.assertEqual(len(results), 2)
        self.assertEqual(results[0][0].id, "1")
        self.assertGreater(results[0][1], results[1][1])


if __name__ == "__main__":
    unittest.main()
