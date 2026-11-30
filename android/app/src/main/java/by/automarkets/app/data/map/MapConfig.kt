package by.automarkets.app.data.map

import android.net.Uri
import by.automarkets.app.BuildConfig

data class Basemap(
    val id: String,
    val title: String,
    val tileUrl: String,
    val attribution: String,
    val minZoom: Int = 7,
    val maxZoom: Int,
)

/**
 * Базовые карты повторяют веб-версию. Слой maps.by включается только если
 * в local.properties задан MAPS_BY_KEY (публичный ключ сервиса).
 */
object MapConfig {
    private val mapsByKey: String = BuildConfig.MAPS_BY_KEY

    val basemaps: List<Basemap> = buildList {
        add(
            Basemap(
                id = "mmm",
                title = "Мультимасштабная",
                tileUrl = "https://nipd.by/elitegis/ogc/ec_Belgeodesy/mmm/tile/default/default28mm/{z}/{y}/{x}",
                attribution = "© nipd.by, Белгеодезия",
                maxZoom = 17,
            ),
        )
        add(
            Basemap(
                id = "aerial",
                title = "Мозаика аэрофото",
                tileUrl = "https://nipd.by/elitegis/ogc/Base_maps/dzz_mp/tile/default/default28mm/{z}/{y}/{x}",
                attribution = "© nipd.by, Белгеодезия",
                maxZoom = 18,
            ),
        )
        if (mapsByKey.isNotBlank()) {
            add(
                Basemap(
                    id = "nav",
                    title = "Навигационная",
                    tileUrl = "https://api.maps.by/api/wmts/noLabel/QGIS/{z}/{y}/{x}?apiKey=${
                        Uri.encode(mapsByKey)
                    }",
                    attribution = "© maps.by",
                    maxZoom = 17,
                ),
            )
        }
    }

    val default: Basemap get() = basemaps.first()
}
