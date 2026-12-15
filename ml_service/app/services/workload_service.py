from collections import defaultdict

DAYS_OF_WEEK = [
    "Понеділок",
    "Вівторок",
    "Середа",
    "Четвер",
    "П'ятниця",
    "Субота",
    "Неділя",
]


def count_back_to_back_streaks(events: list[dict]) -> int:
    by_day: dict[str, list[tuple[float, float]]] = defaultdict(list)
    for event in events:
        start = event.get("start_hour")
        if start is None:
            continue
        duration = float(event.get("duration_hours", 1.5))
        by_day[event["day"]].append((float(start), float(start) + duration))

    streaks = 0
    for intervals in by_day.values():
        intervals.sort(key=lambda item: item[0])
        consecutive = 1
        for idx in range(1, len(intervals)):
            prev_end = intervals[idx - 1][1]
            curr_start = intervals[idx][0]
            if curr_start - prev_end <= 0.35:
                consecutive += 1
                if consecutive == 3:
                    streaks += 1
            else:
                consecutive = 1
    return streaks


def analyze_weekly_workload(events: list[dict], target_weekly_hours: float = 35.0) -> dict:
    daily_hours: dict[str, float] = {day: 0.0 for day in DAYS_OF_WEEK}
    hours_by_category: dict[str, float] = {
        "Навчання": 0.0,
        "Дедлайн": 0.0,
        "Особисте": 0.0,
        "Спорт": 0.0,
    }

    total_hours = 0.0
    deadline_weight = 0.0
    deadline_count = 0

    for event in events:
        duration = float(event.get("duration_hours", 1.5))
        day = event.get("day", "Понеділок")
        category = event.get("category", "Навчання")
        priority = event.get("priority", "medium")

        total_hours += duration
        if day in daily_hours:
            daily_hours[day] = round(daily_hours[day] + duration, 2)
        hours_by_category[category] = round(hours_by_category.get(category, 0.0) + duration, 2)

        if category == "Дедлайн":
            deadline_count += 1
            weight = 1.5 if priority == "high" else (1.0 if priority == "medium" else 0.6)
            deadline_weight += weight

    study_hours = round(hours_by_category["Навчання"] + hours_by_category["Дедлайн"], 2)
    back_to_back_streaks = count_back_to_back_streaks(events)

    non_zero_days = {day: hours for day, hours in daily_hours.items() if hours > 0}
    peak_day = max(non_zero_days, key=lambda d: non_zero_days[d]) if non_zero_days else None
    peak_day_hours = non_zero_days[peak_day] if peak_day else 0.0

    hours_ratio = min(study_hours / max(target_weekly_hours, 1.0), 1.4)
    workload_score = int(round(min(100.0, hours_ratio * 72.0 + deadline_weight * 5.0)))

    sport_recovery = min(hours_by_category["Спорт"] * 3.5, 12.0)
    overload_penalty = max(0.0, peak_day_hours - 6.0) * 6.0
    streak_penalty = back_to_back_streaks * 8.0
    deadline_penalty = deadline_weight * 7.5
    raw_burnout = (hours_ratio * 45.0) + overload_penalty + streak_penalty + deadline_penalty - sport_recovery
    burnout_score = int(round(min(100.0, max(0.0, raw_burnout))))

    if burnout_score >= 75:
        risk_level = "critical"
    elif burnout_score >= 55:
        risk_level = "high"
    elif burnout_score >= 30:
        risk_level = "moderate"
    else:
        risk_level = "low"

    recommendations: list[str] = []
    if peak_day and peak_day_hours >= 7.0:
        recommendations.append(f"Розвантажте {peak_day}: зараз там {peak_day_hours} год занять, перенесіть частину самостійної роботи на легші дні.")
    if back_to_back_streaks > 0:
        recommendations.append("Додайте перерви між трьома і більше парами поспіль, щоб знизити втому.")
    if deadline_count >= 3:
        recommendations.append("Розбийте підготовку до дедлайнів на короткі щоденні блоки по 45 хвилин.")
    if hours_by_category["Спорт"] < 1.5 and study_hours > 15:
        recommendations.append("Додайте хоча б 1.5-2 години фізичної активності на тиждень для відновлення.")
    if not recommendations:
        recommendations.append("Тижневе навантаження збалансоване. Продовжуйте у тому ж темпі.")

    return {
        "total_hours": round(total_hours, 2),
        "study_hours": study_hours,
        "deadline_count": deadline_count,
        "back_to_back_streaks": back_to_back_streaks,
        "peak_day": peak_day,
        "peak_day_hours": round(peak_day_hours, 2),
        "daily_hours": daily_hours,
        "hours_by_category": hours_by_category,
        "workload_score": workload_score,
        "burnout_score": burnout_score,
        "risk_level": risk_level,
        "recommendations": recommendations,
    }
