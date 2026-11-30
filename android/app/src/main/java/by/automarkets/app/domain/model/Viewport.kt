package by.automarkets.app.domain.model

/** Видимая область карты в градусах WGS84. */
data class Viewport(
    val south: Double,
    val west: Double,
    val north: Double,
    val east: Double,
) {
    fun contains(latitude: Double, longitude: Double): Boolean =
        latitude in south..north && longitude in west..east
}
