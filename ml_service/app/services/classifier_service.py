import math
import re
from collections import Counter, defaultdict

CATEGORY_TRAINING_DATA: list[tuple[str, str]] = [
    ("лекція з вищої математики в аудиторії 305", "Навчання"),
    ("лабораторна робота з баз даних та програмування", "Навчання"),
    ("практичне заняття з алгоритмів та структур даних", "Навчання"),
    ("семінар з англійської мови та підготовка до тесту", "Навчання"),
    ("консультація з викладачем по дипломному проєкту", "Навчання"),
    ("екзамен з операційних систем о 9 ранку", "Навчання"),
    ("модульна контрольна з комп'ютерних мереж", "Навчання"),
    ("дедлайн здачі лабораторної роботи до п'ятниці", "Дедлайн"),
    ("терміново здати курсову роботу з баз даних", "Дедлайн"),
    ("останній термін відправки звіту по практиці", "Дедлайн"),
    ("закрити борги та надіслати домашнє завдання до 23:59", "Дедлайн"),
    ("крайній термін реєстрації на конференцію", "Дедлайн"),
    ("тренування в спортзалі о 18:00", "Спорт"),
    ("пробіжка на стадіоні та басейн ввечері", "Спорт"),
    ("баскетбол фізкультура футбольний матч", "Спорт"),
    ("йога розтяжка тренажерний зал кардіо", "Спорт"),
    ("зустріч з друзями на каву після пар", "Особисте"),
    ("запис до лікаря та покупка продуктів", "Особисте"),
    ("день народження друга ввечері у центрі", "Особисте"),
    ("поїздка додому на вихідні та прибирання кімнати", "Особисте"),
]

PRIORITY_TRAINING_DATA: list[tuple[str, str]] = [
    ("терміново дедлайн екзамен іспит здача курсової останній термін сьогодні", "high"),
    ("модуль контрольна захист диплому важлива лабораторна завтра", "high"),
    ("лекція практика семінар тренування робота над проєктом", "medium"),
    ("консультація підготовка до заняття повторення конспекту", "medium"),
    ("кава з друзями фільм прогулянка покупки прибирання хобі", "low"),
    ("відпочинок читання книги розваги вільний час", "low"),
]


def tokenize(text: str) -> list[str]:
    cleaned = re.sub(r"[^a-zа-яіїєґ0-9']+", " ", text.lower())
    tokens = [t for t in cleaned.split() if len(t) >= 2]
    stems = [t[:5] if len(t) > 5 else t for t in tokens]
    return tokens + stems


class NaiveBayesTextClassifier:
    def __init__(self, samples: list[tuple[str, str]]) -> None:
        self.class_counts: Counter[str] = Counter()
        self.token_counts: dict[str, Counter[str]] = defaultdict(Counter)
        self.total_tokens_per_class: Counter[str] = Counter()
        self.vocabulary: set[str] = set()
        self.total_docs = 0
        self.fit(samples)

    def fit(self, samples: list[tuple[str, str]]) -> None:
        self.class_counts.clear()
        self.token_counts.clear()
        self.total_tokens_per_class.clear()
        self.vocabulary.clear()
        self.total_docs = len(samples)

        for text, label in samples:
            self.class_counts[label] += 1
            for token in tokenize(text):
                self.token_counts[label][token] += 1
                self.total_tokens_per_class[label] += 1
                self.vocabulary.add(token)

    def predict(self, text: str) -> tuple[str, float]:
        tokens = tokenize(text)
        vocab_size = max(len(self.vocabulary), 1)
        log_probs: dict[str, float] = {}

        for label, count in self.class_counts.items():
            log_prob = math.log(count / self.total_docs)
            denom = self.total_tokens_per_class[label] + vocab_size
            for token in tokens:
                token_count = self.token_counts[label].get(token, 0)
                log_prob += math.log((token_count + 1.0) / denom)
            log_probs[label] = log_prob

        max_log = max(log_probs.values())
        exp_scores = {label: math.exp(score - max_log) for label, score in log_probs.items()}
        total_exp = sum(exp_scores.values())
        best_label = max(exp_scores, key=lambda key: exp_scores[key])
        confidence = exp_scores[best_label] / total_exp
        return best_label, round(confidence, 4)


class EventClassifierService:
    def __init__(self) -> None:
        self.category_model = NaiveBayesTextClassifier(CATEGORY_TRAINING_DATA)
        self.priority_model = NaiveBayesTextClassifier(PRIORITY_TRAINING_DATA)

    def classify(self, text: str, event_type: str | None = None) -> tuple[str, str, float]:
        category, confidence = self.category_model.predict(text)
        priority, _ = self.priority_model.predict(text)

        lower = text.lower()
        if event_type == "Дедлайн" or any(word in lower for word in ["дедлайн", "здати", "здача", "термін"]):
            category = "Дедлайн"
            confidence = max(confidence, 0.85)
        elif event_type == "Тренування" or event_type == "Спорт":
            category = "Спорт"
            confidence = max(confidence, 0.85)

        if category == "Дедлайн" or any(word in lower for word in ["терміново", "екзамен", "іспит", "сьогодні", "захист"]):
            priority = "high"
        elif category == "Особисте" and priority == "high":
            priority = "medium"

        return category, priority, round(min(confidence, 0.99), 4)
