import re
from dataclasses import dataclass
from datetime import date, timedelta

from app.services.text_postprocessor import normalize_room, normalize_subject

WEEKDAYS = {
    "понеділок": 0,
    "понеділка": 0,
    "понеділку": 0,
    "пн": 0,
    "вівторок": 1,
    "вівторка": 1,
    "вівторку": 1,
    "вт": 1,
    "середа": 2,
    "середу": 2,
    "середи": 2,
    "ср": 2,
    "четвер": 3,
    "четверга": 3,
    "чт": 3,
    "п'ятниця": 4,
    "п'ятницю": 4,
    "пятниця": 4,
    "пятницю": 4,
    "пт": 4,
    "субота": 5,
    "суботу": 5,
    "сб": 5,
    "неділя": 6,
    "неділю": 6,
    "нд": 6,
}

UKR_MONTHS = {
    "січня": 1,
    "лютого": 2,
    "березня": 3,
    "квітня": 4,
    "травня": 5,
    "червня": 6,
    "липня": 7,
    "серпня": 8,
    "вересня": 9,
    "жовтня": 10,
    "листопада": 11,
    "грудня": 12,
}

EVENT_TYPE_KEYWORDS = {
    "лабораторна": "Лабораторна",
    "лабораторної": "Лабораторна",
    "лабораторну": "Лабораторна",
    "лаба": "Лабораторна",
    "лабу": "Лабораторна",
    "лекція": "Лекція",
    "лекцію": "Лекція",
    "лекції": "Лекція",
    "практика": "Практика",
    "практику": "Практика",
    "семінар": "Семінар",
    "екзамен": "Екзамен",
    "іспит": "Екзамен",
    "залік": "Залік",
    "модуль": "Модульний контроль",
    "контрольна": "Контрольна робота",
    "контрольну": "Контрольна робота",
    "дедлайн": "Дедлайн",
    "здача": "Дедлайн",
    "здати": "Дедлайн",
    "консультація": "Консультація",
    "тренування": "Тренування",
    "зал": "Тренування",
    "матч": "Спорт",
    "зустріч": "Зустріч",
    "лікар": "Особисте",
}


@dataclass
class NERResult:
    date: str | None
    time: str | None
    end_time: str | None
    subject: str | None
    room: str | None
    event_type: str | None
    clean_title: str


def resolve_reference_date(reference_date: str | None) -> date:
    if reference_date:
        try:
            return date.fromisoformat(reference_date)
        except ValueError:
            pass
    return date.today()


def extract_date(text: str, base_date: date) -> tuple[str | None, str]:
    lower = text.lower()

    iso_match = re.search(r"\b(\d{4})-(\d{2})-(\d{2})\b", lower)
    if iso_match:
        remaining = text[: iso_match.start()] + " " + text[iso_match.end() :]
        return iso_match.group(0), remaining

    dmy_match = re.search(r"\b(\d{1,2})\.(\d{1,2})(?:\.(\d{2,4}))?\b", lower)
    if dmy_match:
        day = int(dmy_match.group(1))
        month = int(dmy_match.group(2))
        year_raw = dmy_match.group(3)
        year = int(year_raw) if year_raw else base_date.year
        if year < 100:
            year += 2000
        try:
            parsed = date(year, month, day)
            remaining = text[: dmy_match.start()] + " " + text[dmy_match.end() :]
            return parsed.isoformat(), remaining
        except ValueError:
            pass

    month_pattern = "|".join(UKR_MONTHS.keys())
    word_date_match = re.search(rf"\b(\d{{1,2}})\s+({month_pattern})\b", lower)
    if word_date_match:
        day = int(word_date_match.group(1))
        month = UKR_MONTHS[word_date_match.group(2)]
        try:
            parsed = date(base_date.year, month, day)
            remaining = text[: word_date_match.start()] + " " + text[word_date_match.end() :]
            return parsed.isoformat(), remaining
        except ValueError:
            pass

    if "післязавтра" in lower:
        remaining = re.sub(r"\bпіслязавтра\b", " ", text, flags=re.IGNORECASE)
        return (base_date + timedelta(days=2)).isoformat(), remaining

    if "завтра" in lower:
        remaining = re.sub(r"\bзавтра\b", " ", text, flags=re.IGNORECASE)
        return (base_date + timedelta(days=1)).isoformat(), remaining

    if "сьогодні" in lower:
        remaining = re.sub(r"\bсьогодні\b", " ", text, flags=re.IGNORECASE)
        return base_date.isoformat(), remaining

    for weekday_word, target_weekday in WEEKDAYS.items():
        pattern = rf"\b(?:у|в|на)?\s*{re.escape(weekday_word)}\b"
        match = re.search(pattern, lower)
        if match:
            days_ahead = (target_weekday - base_date.weekday()) % 7
            if days_ahead == 0:
                days_ahead = 7
            remaining = text[: match.start()] + " " + text[match.end() :]
            return (base_date + timedelta(days=days_ahead)).isoformat(), remaining

    return None, text


def extract_time(text: str) -> tuple[str | None, str | None, str]:
    range_match = re.search(
        r"(?:з|від)?\s*(\d{1,2}[:.]\d{2})\s*(?:-|до|—)\s*(\d{1,2}[:.]\d{2})",
        text,
        flags=re.IGNORECASE,
    )
    if range_match:
        start_time = range_match.group(1).replace(".", ":").zfill(5)
        end_time = range_match.group(2).replace(".", ":").zfill(5)
        remaining = text[: range_match.start()] + " " + text[range_match.end() :]
        return start_time, end_time, remaining

    single_match = re.search(
        r"(?:о|об|на|до)?\s*(\d{1,2})[:.](\d{2})\b",
        text,
        flags=re.IGNORECASE,
    )
    if single_match:
        hour = int(single_match.group(1))
        minute = int(single_match.group(2))
        if 0 <= hour <= 23 and 0 <= minute <= 59:
            formatted = f"{hour:02d}:{minute:02d}"
            remaining = text[: single_match.start()] + " " + text[single_match.end() :]
            return formatted, None, remaining

    hour_only = re.search(r"(?:о|об|на)\s*(\d{1,2})\s*(?:год|годині)?\b", text, flags=re.IGNORECASE)
    if hour_only:
        hour = int(hour_only.group(1))
        if 0 <= hour <= 23:
            formatted = f"{hour:02d}:00"
            remaining = text[: hour_only.start()] + " " + text[hour_only.end() :]
            return formatted, None, remaining

    return None, None, text


def extract_room(text: str) -> tuple[str | None, str]:
    room_match = re.search(
        r"(?:в|у|на)?\s*(?:(?:ауд\.?|аудиторія|аудиторії|каб\.?|кабінет)\s*\d{2,4}\s*[а-яa-z]?|\b(?:онлайн|zoom|teams|meet|спортзал|бібліотека|бібліотеці)\b)",
        text,
        flags=re.IGNORECASE,
    )
    if room_match:
        raw = room_match.group(0).strip()
        raw = re.sub(r"^(?:в|у|на)\s+", "", raw, flags=re.IGNORECASE)
        normalized = normalize_room(raw)
        remaining = text[: room_match.start()] + " " + text[room_match.end() :]
        return normalized, remaining
    return None, text


def extract_event_type(text: str) -> tuple[str | None, str]:
    lower = text.lower()
    for keyword, canonical in EVENT_TYPE_KEYWORDS.items():
        match = re.search(rf"\b{re.escape(keyword)}\b", lower)
        if match:
            remaining = text[: match.start()] + " " + text[match.end() :]
            return canonical, remaining
    return None, text


def extract_subject(remaining_text: str) -> str | None:
    prep_match = re.search(r"\b(?:з|по|із|зі)\s+([А-ЯІЇЄҐа-яіїєґA-Za-z0-9'\-\s]{3,50})", remaining_text)
    if prep_match:
        candidate = prep_match.group(1).strip(" ,.;:-")
        if candidate:
            return normalize_subject(candidate)

    cleaned = re.sub(r"\b(треба|потрібно|необхідно|маю|буде|пройде|мені|до|на|в|у|з|по|і|та)\b", " ", remaining_text, flags=re.IGNORECASE)
    cleaned = re.sub(r"\s+", " ", cleaned).strip(" ,.;:-")
    if len(cleaned) >= 3:
        return normalize_subject(cleaned)
    return None


def extract_entities(text: str, reference_date: str | None = None) -> NERResult:
    base_date = resolve_reference_date(reference_date)

    extracted_date, rest = extract_date(text, base_date)
    start_time, end_time, rest = extract_time(rest)
    room, rest = extract_room(rest)
    event_type, rest_without_type = extract_event_type(rest)
    subject = extract_subject(rest_without_type)

    if event_type and subject:
        clean_title = f"{event_type}: {subject}"
    elif subject:
        clean_title = subject
    elif event_type:
        clean_title = event_type
    else:
        clean_title = re.sub(r"\s+", " ", text).strip()

    return NERResult(
        date=extracted_date,
        time=start_time,
        end_time=end_time,
        subject=subject,
        room=room,
        event_type=event_type,
        clean_title=clean_title,
    )
