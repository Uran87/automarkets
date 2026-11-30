package by.automarkets.app.data.api

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
data class ArcgisError(
    val message: String? = null,
)

@Serializable
data class ArcgisResponse<F>(
    val features: List<F> = emptyList(),
    val exceededTransferLimit: Boolean = false,
    val error: ArcgisError? = null,
)

@Serializable
data class PointGeometry(
    val x: Double,
    val y: Double,
)

@Serializable
data class RouteGeometry(
    val paths: List<List<List<Double>>> = emptyList(),
)

@Serializable
data class StopAttributes(
    @SerialName("address") val address: String? = null,
    @SerialName("schedule") val schedule: String? = null,
    @SerialName("time_to_arrival_text") val timeToArrivalText: String? = null,
)

@Serializable
data class RouteAttributes(
    @SerialName("id") val id: Long? = null,
    @SerialName("ObjectName") val objectName: String? = null,
    @SerialName("Route") val route: String? = null,
    @SerialName("shadule") val schedule: String? = null,
)

@Serializable
data class StopFeature(
    val attributes: StopAttributes = StopAttributes(),
    val geometry: PointGeometry? = null,
)

@Serializable
data class RouteFeature(
    val attributes: RouteAttributes = RouteAttributes(),
    val geometry: RouteGeometry? = null,
)
