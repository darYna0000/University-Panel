import re

LATIN_TO_CYRILLIC = str.maketrans({
    "A": "А",
    "B": "В",
    "C": "С",
    "E": "Е",
    "H": "Н",
    "I": "І",
    "K": "К",
    "M": "М",
    "O": "О",
    "P": "Р",
    "T": "Т",
    "X": "Х",
    "a": "а",
    "c": "с",
    "e": "е",
    "i": "і",
    "o": "о",
    "p": "р",
    "x": "х",
    "y": "у",
})

SUBJECT_ALIASES = {
    "вища мат": "Вища математика",
    "вища матем": "Вища математика",
    "вища математика": "Вища математика",
    "лін алгебра": "Лінійна алгебра",
    "лінійна алг": "Лінійна алгебра",
    "дискретна мат": "Дискретна математика",
    "ооп": "Об'єктно-орієнтоване програмування",
    "бази даних": "Бази даних",
    "бд": "Бази даних",
    "алг та структ даних": "Алгоритми та структури даних",
    "алгоритми та структури даних": "Алгоритми та структури даних",
    "веб програмування": "Веб-програмування",
    "веб-програмування": "Веб-програмування",
    "комп мережі": "Комп'ютерні мережі",
    "комп'ютерні мережі": "Комп'ютерні мережі",
    "операційні системи": "Операційні системи",
    "ос": "Операційні системи",
    "англійська мова": "Англійська мова",
    "англ мова": "Англійська мова",
    "фізичне виховання": "Фізичне виховання",
    "фізкультура": "Фізичне виховання",
    "машинне навчання": "Машинне навчання",
    "ші": "Штучний інтелект",
}


def clean_ocr_noise(text: str) -> str:
    cleaned = re.sub(r"[|_~`]+", " ", text)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned


def fix_cyrillic_homoglyphs(word: str) -> str:
    if re.search(r"[А-Яа-яІіЇїЄєҐґ]", word):
        fixed = word.translate(LATIN_TO_CYRILLIC)
        fixed = re.sub(r"(?<=[А-Яа-яІіЇїЄєҐґ])0(?=[А-Яа-яІіЇїЄєҐґ])", "о", fixed)
        fixed = re.sub(r"(?<=[А-Яа-яІіЇїЄєҐґ])3(?=[А-Яа-яІіЇїЄєҐґ])", "з", fixed)
        return fixed
    return word


def fix_ocr_text(text: str) -> str:
    cleaned = clean_ocr_noise(text)
    tokens = cleaned.split(" ")
    fixed_tokens = [fix_cyrillic_homoglyphs(token) for token in tokens if token]
    return " ".join(fixed_tokens)


def normalize_room(raw_room: str) -> str:
    cleaned = fix_ocr_text(raw_room)
    lower = cleaned.lower()
    if any(word in lower for word in ["онлайн", "online", "zoom", "teams", "meet", "дистанц"]):
        return "Онлайн"

    match = re.search(r"(?:ауд\.?|аудиторія|каб\.?|а\.)?\s*(\d{2,4}(?:\s*-\s*[а-яa-z]\b|[а-яa-z]\b)?)", lower)
    if match:
        room_code = re.sub(r"[\s-]+", "", match.group(1)).lower()
        return f"ауд. {room_code}"

    return cleaned


def normalize_subject(raw_subject: str) -> str:
    cleaned = fix_ocr_text(raw_subject)
    cleaned = re.sub(r"\s*\.\s*", " ", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip(" ,.;:-")
    if not cleaned:
        return ""

    key = cleaned.lower()
    if key in SUBJECT_ALIASES:
        return SUBJECT_ALIASES[key]

    for alias, full_name in SUBJECT_ALIASES.items():
        if key.startswith(alias) and len(alias) >= 4:
            return full_name

    return cleaned[0].upper() + cleaned[1:]
