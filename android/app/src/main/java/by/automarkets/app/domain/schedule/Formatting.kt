package by.automarkets.app.domain.schedule

import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter

private val TIME_FORMAT: DateTimeFormatter = DateTimeFormatter.ofPattern("HH:mm")

fun formatMinskTime(date: ZonedDateTime?): String =
    date?.format(TIME_FORMAT) ?: "—"
