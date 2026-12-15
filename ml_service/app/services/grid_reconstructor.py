import re
from dataclasses import dataclass

from app.config import settings
from app.services.ocr_service import RawOCRBox
from app.services.text_postprocessor import fix_ocr_text, normalize_room, normalize_subject

DAY_ALIASES = {
    "понеділок": "Понеділок",
    "пн": "Понеділок",
    "вівторок": "Вівторок",
    "вт": "Вівторок",
    "середа": "Середа",
    "ср": "Середа",
    "четвер": "Четвер",
    "чт": "Четвер",
    "п'ятниця": "П'ятниця",
    "пятниця": "П'ятниця",
    "пт": "П'ятниця",
    "субота": "Субота",
    "сб": "Субота",
}


@dataclass
class ReconstructedEvent:
    day: str
    pair_number: int
    time_range: str
    week_type: str
    subject: str
    lesson_type: str
    room: str
    teacher: str
    raw_text: str
    confidence: float


def box_center(box: RawOCRBox) -> tuple[float, float]:
    return (box.x1 + box.x2) / 2.0, (box.y1 + box.y2) / 2.0


def match_day_header(text: str) -> str | None:
    cleaned = fix_ocr_text(text).lower().strip(" .:-")
    if cleaned in DAY_ALIASES:
        return DAY_ALIASES[cleaned]
    for alias, canonical in DAY_ALIASES.items():
        if len(alias) > 2 and alias in cleaned:
            return canonical
    return None


def match_pair_number(text: str) -> int | None:
    cleaned = fix_ocr_text(text).lower()
    pair_match = re.search(r"\b([1-7])\s*(?:пара|п\.?)?\b", cleaned)
    if pair_match and len(cleaned) <= 12:
        return int(pair_match.group(1))

    for pair_num, time_range in settings.pair_times.items():
        start_time = time_range.split("-")[0].strip()
        if start_time in cleaned or start_time.replace(":", ".") in cleaned:
            return pair_num
    return None


def detect_week_type(text: str) -> str:
    lower = text.lower()
    if any(marker in lower for marker in ["чис", "верх", "1/2"]):
        return "numerator"
    if any(marker in lower for marker in ["знам", "нижн", "2/2"]):
        return "denominator"
    return "both"


def detect_lesson_type(text: str) -> str:
    lower = text.lower()
    if any(marker in lower for marker in ["лаб", "лр"]):
        return "Лабораторна"
    if any(marker in lower for marker in ["практ", "пр.", "пз", "семінар"]):
        return "Практика"
    return "Лекція"


def parse_cell_details(raw_text: str) -> tuple[str, str, str, str]:
    cleaned = fix_ocr_text(raw_text)
    lesson_type = detect_lesson_type(cleaned)

    room = ""
    room_match = re.search(
        r"(?:ауд\.?|аудиторія|каб\.?)\s*\d{2,4}\s*[а-яa-z]?|\b(?:онлайн|zoom|teams|meet)\b",
        cleaned,
        flags=re.IGNORECASE,
    )
    if room_match:
        room = normalize_room(room_match.group(0))
        cleaned = (cleaned[: room_match.start()] + " " + cleaned[room_match.end() :]).strip()

    teacher = ""
    teacher_match = re.search(
        r"(?:доц\.?|проф\.?|ас\.?|ст\.?\s*викл\.?)?\s*[А-ЯІЇЄҐ][а-яіїєґ']+\s+[А-ЯІЇЄҐ]\.\s*[А-ЯІЇЄҐ]\.",
        cleaned,
    )
    if teacher_match:
        teacher = teacher_match.group(0).strip()
        cleaned = (cleaned[: teacher_match.start()] + " " + cleaned[teacher_match.end() :]).strip()

    subject_raw = re.sub(
        r"\b(лекція|лек\.?|практика|практ\.?|лабораторна|лаб\.?|чисельник|чис\.?|знаменник|знам\.?|1/2|2/2)\b",
        "",
        cleaned,
        flags=re.IGNORECASE,
    )
    subject = normalize_subject(subject_raw) or fix_ocr_text(raw_text)
    return subject, lesson_type, room, teacher


def cluster_vertical_blocks(boxes: list[RawOCRBox], row_top: float, row_bottom: float) -> list[list[RawOCRBox]]:
    if not boxes:
        return []
    sorted_boxes = sorted(boxes, key=lambda b: (b.y1, b.x1))
    if len(sorted_boxes) == 1:
        return [sorted_boxes]

    row_height = max(row_bottom - row_top, 1.0)
    gap_threshold = max(row_height * 0.16, 14.0)

    groups: list[list[RawOCRBox]] = [[sorted_boxes[0]]]
    for box in sorted_boxes[1:]:
        prev_bottom = max(item.y2 for item in groups[-1])
        if box.y1 - prev_bottom >= gap_threshold:
            groups.append([box])
        else:
            groups[-1].append(box)
    return groups


def reconstruct_schedule_grid(boxes: list[RawOCRBox]) -> list[ReconstructedEvent]:
    if not boxes:
        return []

    pages = sorted({box.page for box in boxes})
    events: list[ReconstructedEvent] = []

    for page in pages:
        page_boxes = [box for box in boxes if box.page == page]
        day_columns: list[tuple[str, float]] = []
        pair_rows: list[tuple[int, float, float]] = []
        header_boxes: set[int] = set()

        for idx, box in enumerate(page_boxes):
            day = match_day_header(box.text)
            if day is not None:
                cx, _ = box_center(box)
                day_columns.append((day, cx))
                header_boxes.add(idx)
                continue

            pair_num = match_pair_number(box.text)
            if pair_num is not None:
                pair_rows.append((pair_num, box.y1, box.y2))
                header_boxes.add(idx)

        if not day_columns or not pair_rows:
            continue

        day_columns.sort(key=lambda item: item[1])
        pair_rows.sort(key=lambda item: item[1])

        col_bounds: list[tuple[str, float, float]] = []
        for idx, (day, cx) in enumerate(day_columns):
            left = 0.0 if idx == 0 else (day_columns[idx - 1][1] + cx) / 2.0
            right = float("inf") if idx == len(day_columns) - 1 else (cx + day_columns[idx + 1][1]) / 2.0
            col_bounds.append((day, left, right))

        row_bounds: list[tuple[int, float, float]] = []
        for idx, (pair_num, y1, y2) in enumerate(pair_rows):
            cy = (y1 + y2) / 2.0
            top = 0.0 if idx == 0 else (pair_rows[idx - 1][1] + pair_rows[idx - 1][2]) / 2.0
            if idx > 0:
                top = (top + cy) / 2.0
            bottom = float("inf") if idx == len(pair_rows) - 1 else (cy + (pair_rows[idx + 1][1] + pair_rows[idx + 1][2]) / 2.0) / 2.0
            row_bounds.append((pair_num, top, bottom))

        cells: dict[tuple[str, int], list[RawOCRBox]] = {}
        min_header_y = max(
            [page_boxes[idx].y2 for idx, box in enumerate(page_boxes) if idx in header_boxes and match_day_header(box.text)],
            default=0.0,
        )

        for idx, box in enumerate(page_boxes):
            if idx in header_boxes:
                continue
            cx, cy = box_center(box)
            if cy <= min_header_y:
                continue

            matched_day = None
            for day, left, right in col_bounds:
                if left <= cx < right:
                    matched_day = day
                    break

            matched_pair = None
            for pair_num, top, bottom in row_bounds:
                if top <= cy < bottom:
                    matched_pair = pair_num
                    break

            if matched_day and matched_pair:
                cells.setdefault((matched_day, matched_pair), []).append(box)

        row_lookup = {pair_num: (top, bottom) for pair_num, top, bottom in row_bounds}

        for (day, pair_num), cell_boxes in cells.items():
            top, bottom = row_lookup[pair_num]
            finite_bottom = bottom if bottom != float("inf") else max(b.y2 for b in cell_boxes) + 20.0
            sub_blocks = cluster_vertical_blocks(cell_boxes, top, finite_bottom)

            for block_index, block in enumerate(sub_blocks[:2]):
                raw_text = " ".join(b.text for b in sorted(block, key=lambda b: (b.y1, b.x1)))
                explicit_week = detect_week_type(raw_text)
                if explicit_week != "both":
                    week_type = explicit_week
                elif len(sub_blocks) >= 2:
                    week_type = "numerator" if block_index == 0 else "denominator"
                else:
                    week_type = "both"

                subject, lesson_type, room, teacher = parse_cell_details(raw_text)
                avg_conf = sum(b.confidence for b in block) / len(block)

                events.append(
                    ReconstructedEvent(
                        day=day,
                        pair_number=pair_num,
                        time_range=settings.pair_times.get(pair_num, ""),
                        week_type=week_type,
                        subject=subject,
                        lesson_type=lesson_type,
                        room=room,
                        teacher=teacher,
                        raw_text=raw_text,
                        confidence=round(avg_conf, 4),
                    )
                )

    day_order = {
        "Понеділок": 1,
        "Вівторок": 2,
        "Середа": 3,
        "Четвер": 4,
        "П'ятниця": 5,
        "Субота": 6,
    }
    week_order = {"both": 0, "numerator": 1, "denominator": 2}
    events.sort(key=lambda e: (day_order.get(e.day, 99), e.pair_number, week_order.get(e.week_type, 9)))
    return events
