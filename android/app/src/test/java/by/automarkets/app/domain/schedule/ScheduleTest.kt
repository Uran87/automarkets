package by.automarkets.app.domain.schedule

import java.time.ZonedDateTime
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class ScheduleTest {
    private val wednesday = MinskNow(day = 3, minutes = 16 * 60 + 10.0)
    private val fixedNow = ZonedDateTime.of(2026, 11, 25, 16, 10, 0, 0, MINSK_ZONE)
    private val entry = ScheduleEntry(day = 3, start = 16 * 60, end = 16 * 60 + 30, org = "Org")

    @Test
    fun parsesScheduleEntries() {
        val entries = parseSchedule(
            "Среда - 16:00–16:30, Могилевское районное потребительское общество; " +
                "Суббота - 10:00-11:00, РУП Белпочта",
        )

        assertEquals(2, entries.size)
        assertEquals(3, entries[0].day)
        assertEquals(16 * 60, entries[0].start)
        assertEquals(16 * 60 + 30, entries[0].end)
        assertEquals("Могилевское районное потребительское общество", entries[0].org)
        assertEquals(6, entries[1].day)
    }

    @Test
    fun detectsArrivedStop() {
        val state = computeStopState(
            entries = listOf(entry),
            serviceMinutes = null,
            now = wednesday,
            nowDateTime = fixedNow,
        )

        assertEquals(StopStatus.ARRIVED, state.status)
        assertEquals(0, state.minutes ?: -1)
        assertEquals("Прибыла", etaLabel(state))
        assertEquals("16:30", formatMinskTime(state.departure))
    }

    @Test
    fun detectsSoonArrival() {
        val state = computeStopState(
            entries = listOf(entry),
            serviceMinutes = null,
            now = MinskNow(day = 3, minutes = 15 * 60 + 30.0),
            nowDateTime = fixedNow,
        )

        assertEquals(StopStatus.SOON, state.status)
        assertEquals(30, state.minutes ?: -1)
        assertEquals("30 мин", etaLabel(state))
    }

    @Test
    fun detectsLaterArrival() {
        val state = computeStopState(
            entries = listOf(entry),
            serviceMinutes = null,
            now = MinskNow(day = 3, minutes = 15 * 60.0),
            nowDateTime = fixedNow,
        )

        assertEquals(StopStatus.LATER, state.status)
        assertEquals(60, state.minutes ?: -1)
    }

    @Test
    fun parsesServiceMinutes() {
        assertEquals(3 * 1440 + 16, parseServiceMinutes("3 д 0 ч 16 мин") ?: -1)
        assertEquals(0, parseServiceMinutes("Прибыла на остановке") ?: -1)
        assertNull(parseServiceMinutes("нет данных"))
    }
}
