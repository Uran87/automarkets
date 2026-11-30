package by.automarkets.app.data.map

import org.osmdroid.tileprovider.tilesource.OnlineTileSourceBase
import org.osmdroid.util.MapTileIndex

/**
 * osmdroid по умолчанию подставляет {z}/{x}/{y}, а сервисы БЕЛГЕОДЕЗИИ
 * и maps.by ждут {z}/{y}/{x}. Поэтому шаблон подставляем вручную.
 */
class TemplateTileSource(
    name: String,
    minZoom: Int,
    maxZoom: Int,
    private val template: String,
    copyright: String,
) : OnlineTileSourceBase(
    name,
    minZoom,
    maxZoom,
    256,
    ".png",
    arrayOf(template),
    copyright,
) {
    override fun getTileURLString(pMapTileIndex: Long): String =
        template
            .replace("{z}", MapTileIndex.getZoom(pMapTileIndex).toString())
            .replace("{x}", MapTileIndex.getX(pMapTileIndex).toString())
            .replace("{y}", MapTileIndex.getY(pMapTileIndex).toString())
}

fun Basemap.tileSource(): TemplateTileSource =
    TemplateTileSource(
        name = id,
        minZoom = minZoom,
        maxZoom = maxZoom,
        template = tileUrl,
        copyright = attribution,
    )
