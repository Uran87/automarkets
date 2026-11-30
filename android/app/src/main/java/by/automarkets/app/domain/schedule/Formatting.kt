package by.automarkets.app.domain.schedule

import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter

private val TIME_FORMAT: DateTimeFormatter = DateTimeFormatter.ofPattern("HH:mm")

fun formatMinskTime(date: ZonedDateTime?): String =
    date?.format(TIME_FORMAT) ?: "—"

/** Минуты от начала суток → «ЧЧ:ММ» с переходом через полночь. */
fun minutesToHHMM(value: Int): String {
    val normalized = ((value % 1440) + 1440) % 1440
    val hours = normalized / 60
    val minutes = normalized % 60
    return "%02d:%02d".format(hours, minutes)
}
