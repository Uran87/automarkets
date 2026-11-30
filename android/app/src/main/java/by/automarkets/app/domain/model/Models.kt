package by.automarkets.app.domain.model

import by.automarkets.app.domain.schedule.ScheduleEntry
import by.automarkets.app.domain.schedule.StopState

data class GeoPointLite(
    val longitude: Double,
    val latitude: Double,
)

data class Stop(
    val id: String,
    val address: String,
    val rawSchedule: String,
    val serviceText: String,
    val longitude: Double,
    val latitude: Double,
    val entries: List<ScheduleEntry>,
    val organizations: List<String>,
)

data class Route(
    val id: String,
    val number: String,
    val organization: String,
    val rawSchedule: String,
    val paths: List<List<GeoPointLite>>,
    val color: Int,
)

data class BoardEntry(
    val stop: Stop,
    val state: StopState,
    val organization: String,
)

data class OrgFilter(
    val name: String,
    val count: Int,
    val color: Int,
)

data class Snapshot(
    val stops: List<Stop>,
    val routes: List<Route>,
)
