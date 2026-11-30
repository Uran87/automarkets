package by.automarkets.app.data.repository

import by.automarkets.app.data.api.ArcgisApi
import by.automarkets.app.domain.model.GeoPointLite
import by.automarkets.app.domain.model.OrgColors
import by.automarkets.app.domain.model.Route
import by.automarkets.app.domain.model.Snapshot
import by.automarkets.app.domain.model.Stop
import by.automarkets.app.domain.model.normalizeOrg
import by.automarkets.app.domain.schedule.parseSchedule
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope

class AutomarketsRepository(
    private val api: ArcgisApi = ArcgisApi(),
) {
    suspend fun load(): Snapshot = coroutineScope {
        val stopsDeferred = async { api.fetchStops() }
        val routesDeferred = async { api.fetchRoutes() }

        val routeFeatures = routesDeferred.await()
        val routes = routeFeatures.mapIndexedNotNull { index, feature ->
            val geometry = feature.geometry ?: return@mapIndexedNotNull null
            val attributes = feature.attributes

            val paths = geometry.paths.mapNotNull { path ->
                path.mapNotNull { point ->
                    if (point.size >= 2) GeoPointLite(point[0], point[1]) else null
                }.takeIf { it.size >= 2 }
            }
            if (paths.isEmpty()) return@mapIndexedNotNull null

            val organization = attributes.objectName
                ?.trim()
                ?.takeUnless { it.isEmpty() }
                ?: "Без организации"

            Route(
                id = "route:${attributes.id ?: index}",
                number = attributes.route?.trim().orEmpty(),
                organization = organization,
                rawSchedule = attributes.schedule.orEmpty(),
                paths = paths,
                color = OrgColors.forOrg(organization),
            )
        }

        val aliases = routes.associate { route ->
            normalizeOrg(route.organization) to route.organization
        }

        val stops = stopsDeferred.await().mapNotNull { feature ->
            val geometry = feature.geometry ?: return@mapNotNull null
            val attributes = feature.attributes

            val entries = parseSchedule(attributes.schedule)
            val organizations = entries
                .map { entry -> aliases[normalizeOrg(entry.org)] ?: entry.org }
                .filter { it.isNotBlank() }
                .distinct()

            val address = attributes.address
                ?.trim()
                ?.takeUnless { it.isEmpty() }
                ?: "Остановка автолавки"

            Stop(
                id = "stop:$address|${geometry.x}|${geometry.y}",
                address = address,
                rawSchedule = attributes.schedule.orEmpty(),
                serviceText = attributes.timeToArrivalText.orEmpty(),
                longitude = geometry.x,
                latitude = geometry.y,
                entries = entries,
                organizations = organizations,
            )
        }

        Snapshot(stops = stops, routes = routes)
    }
}
