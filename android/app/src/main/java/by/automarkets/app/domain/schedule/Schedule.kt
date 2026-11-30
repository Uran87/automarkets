package by.automarkets.app.domain.schedule

import java.time.ZoneId
import java.time.ZonedDateTime
import kotlin.math.max
import kotlin.math.roundToInt
import kotlin.math.roundToLong
import kotlin.math.floor

/** Часовой пояс расписаний — Беларусь, UTC+3. */
val MINSK_ZONE: ZoneId = ZoneId.of("Europe/Minsk")

/** День недели: 0 — воскресенье, 1 — понедельник, … */
data class MinskNow(
    val day: Int,
    val minutes: Double,
)

data class ScheduleEntry(
    val day: Int,
    val start: Int,
    val end: Int,
    val org: String,
)

enum class StopStatus {
    ARRIVED,
    SOON,
    LATER,
}

data class StopState(
    val status: StopStatus,
    /** Минут до прибытия; 0, если автолавка уже на остановке. */
    val minutes: Int?,
    val arrival: ZonedDateTime?,
    val departure: ZonedDateTime?,
    val current: ScheduleEntry?,
    val nextEntry: ScheduleEntry?,
    val serviceMinutes: Int?,
)

val DAY_LABELS = listOf(
    "Воскресенье",
    "Понедельник",
    "Вторник",
    "Среда",
    "Четверг",
    "Пятница",
    "Суббота",
)

private val DAY_INDEX = mapOf(
    "воскресенье" to 0,
    "вс" to 0,
    "понедельник" to 1,
    "пн" to 1,
    "вторник" to 2,
    "вт" to 2,
    "среда" to 3,
    "ср" to 3,
    "четверг" to 4,
    "чт" to 4,
    "пятница" to 5,
    "пт" to 5,
    "суббота" to 6,
    "сб" to 6,
)

private val DAY_KEYS = DAY_INDEX.keys.sortedByDescending { it.length }

private val TIME_RANGE =
    Regex("""(\d{1,2})[:.](\d{2})\s*[-–—−]\s*(\d{1,2})[:.](\d{2})""")

private val SERVICE_PART = Regex("""(\d+)\s*(д|ч|мин)""")

/** Текущее время в Минске независимо от часового пояса устройства. */
fun minskNow(now: ZonedDateTime = ZonedDateTime.now(MINSK_ZONE)): MinskNow {
    val day = now.dayOfWeek.value % 7
    val minutes = now.hour * 60.0 + now.minute + now.second / 60.0
    return MinskNow(day = day, minutes = minutes)
}

private fun findDay(text: String): Int? {
    val normalized = text.lowercase()
    for (key in DAY_KEYS) {
        val pattern = Regex("(^|[^а-яё])${Regex.escape(key)}([^а-яё]|$)")
        if (pattern.containsMatchIn(normalized)) return DAY_INDEX[key]
    }
    return null
}

/** Разбирает строку расписания остановки в набор окон стоянки. */
fun parseSchedule(raw: String?): List<ScheduleEntry> {
    if (raw.isNullOrBlank()) return emptyList()

    val entries = mutableListOf<ScheduleEntry>()
    for (chunk in raw.split(Regex("[;\\n]+"))) {
        val text = chunk.trim()
        if (text.isEmpty()) continue

        val range = TIME_RANGE.find(text) ?: continue
        val start = range.groupValues[1].toInt() * 60 + range.groupValues[2].toInt()
        val endRaw = range.groupValues[3].toInt() * 60 + range.groupValues[4].toInt()
        val day = findDay(text.substring(0, range.range.first)) ?: continue

        val tail = text.substring(range.range.last + 1)
            .replace(Regex("^[\\s,;–—-]+"), "")
            .replace(Regex("[\\s,;]+$"), "")
            .trim()

        entries += ScheduleEntry(
            day = day,
            start = start,
            end = if (endRaw < start) endRaw + 1440 else endRaw,
            org = tail,
        )
    }
    return entries
}

/**
 * Разбирает строку вида «3 д 0 ч 16 мин» в минуты.
 * Используется как резерв, если расписание не удалось разобрать.
 */
fun parseServiceMinutes(text: String?): Int? {
    if (text.isNullOrBlank()) return null
    if (Regex("прибыл|на месте|на остановке", RegexOption.IGNORE_CASE).containsMatchIn(text)) {
        return 0
    }

    var total = 0
    var found = false
    for (match in SERVICE_PART.findAll(text)) {
        found = true
        val value = match.groupValues[1].toInt()
        total += when (match.groupValues[2]) {
            "д" -> value * 1440
            "ч" -> value * 60
            else -> value
        }
    }
    return if (found) total else null
}

/**
 * Определяет состояние остановки:
 *  - ARRIVED — сейчас идёт окно стоянки;
 *  - SOON — ближайшее прибытие менее чем через час;
 *  - LATER — в остальных случаях.
 */
fun computeStopState(
    entries: List<ScheduleEntry>,
    serviceMinutes: Int?,
    now: MinskNow = minskNow(),
    nowDateTime: ZonedDateTime = ZonedDateTime.now(MINSK_ZONE),
    soonMinutes: Int = 60,
): StopState {
    var current: ScheduleEntry? = null
    var next: Pair<ScheduleEntry, Double>? = null

    for (entry in entries) {
        val daysAhead = (entry.day - now.day + 7) % 7

        if (daysAhead == 0 && now.minutes >= entry.start && now.minutes <= entry.end) {
            current = entry
            break
        }

        var diff = if (daysAhead == 0) {
            entry.start - now.minutes
        } else {
            daysAhead * 1440.0 + entry.start - now.minutes
        }
        if (diff < 0) diff += 7 * 1440

        val candidate = next
        if (candidate == null || diff < candidate.second) {
            next = entry to diff
        }
    }

    if (current != null) {
        val startOffset = (current.start - now.minutes).roundToLong()
        val endOffset = (current.end - now.minutes).roundToLong()
        return StopState(
            status = StopStatus.ARRIVED,
            minutes = 0,
            arrival = nowDateTime.plusMinutes(startOffset),
            departure = nowDateTime.plusMinutes(endOffset),
            current = current,
            nextEntry = current,
            serviceMinutes = serviceMinutes,
        )
    }

    val nextPair = next
    if (nextPair != null) {
        val minutes = max(0.0, nextPair.second).roundToInt()
        return StopState(
            status = if (minutes < soonMinutes) StopStatus.SOON else StopStatus.LATER,
            minutes = minutes,
            arrival = nowDateTime.plusMinutes(minutes.toLong()),
            departure = null,
            current = null,
            nextEntry = nextPair.first,
            serviceMinutes = serviceMinutes,
        )
    }

    if (serviceMinutes != null) {
        return StopState(
            status = if (serviceMinutes < soonMinutes) StopStatus.SOON else StopStatus.LATER,
            minutes = serviceMinutes,
            arrival = nowDateTime.plusMinutes(serviceMinutes.toLong()),
            departure = null,
            current = null,
            nextEntry = null,
            serviceMinutes = serviceMinutes,
        )
    }

    return StopState(
        status = StopStatus.LATER,
        minutes = null,
        arrival = null,
        departure = null,
        current = null,
        nextEntry = null,
        serviceMinutes = serviceMinutes,
    )
}

/** Короткая подпись для табло: «Прибыла», «12 мин», «2 ч», «3 д». */
fun etaLabel(state: StopState): String {
    if (state.status == StopStatus.ARRIVED) return "Прибыла"
    val minutes = state.minutes ?: return "—"
    val value = floor(max(1, minutes).toDouble()).toInt()
    return when {
        value < 60 -> "$value мин"
        value < 1440 -> "${value / 60} ч"
        else -> "${value / 1440} д"
    }
}
