package by.automarkets.app.ui

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Drawable
import androidx.core.content.ContextCompat
import by.automarkets.app.R
import by.automarkets.app.domain.model.Route
import by.automarkets.app.domain.model.Stop
import by.automarkets.app.domain.schedule.StopState
import by.automarkets.app.domain.schedule.StopStatus
import by.automarkets.app.domain.schedule.etaLabel
import by.automarkets.app.domain.schedule.formatMinskTime
import org.osmdroid.util.GeoPoint
import org.osmdroid.views.MapView
import org.osmdroid.views.overlay.Marker
import org.osmdroid.views.overlay.Overlay
import org.osmdroid.views.overlay.Polyline

/** Перерисовывает маршруты и остановки поверх базовой карты. */
class MapOverlayController(
    private val mapView: MapView,
) {
    private val dynamicOverlays = mutableListOf<Overlay>()

    fun render(
        routes: List<Route>,
        stops: List<Stop>,
        states: Map<String, StopState>,
        visibleOrgs: Set<String>,
        selectedStopId: String?,
        onStopClick: (Stop) -> Unit,
    ) {
        mapView.overlays.removeAll(dynamicOverlays.toSet())
        dynamicOverlays.clear()

        routes.forEach { route ->
            if (route.organization !in visibleOrgs) return@forEach

            route.paths.forEach { path ->
                if (path.size < 2) return@forEach
                val points = path.map { GeoPoint(it.latitude, it.longitude) }
                val line = Polyline(mapView).apply {
                    setPoints(points)
                    outlinePaint.color = route.color
                    outlinePaint.strokeWidth = 5f
                    setOnClickListener { _, _, _ -> true }
                }
                dynamicOverlays += line
            }
        }

        stops.forEach { stop ->
            val visible = stop.organizations.isEmpty() ||
                stop.organizations.any { it in visibleOrgs }
            if (!visible) return@forEach

            val state = states[stop.id]
            val marker = Marker(mapView).apply {
                position = GeoPoint(stop.latitude, stop.longitude)
                setAnchor(Marker.ANCHOR_CENTER, Marker.ANCHOR_BOTTOM)
                icon = stopIcon(state, stop.id == selectedStopId)
                title = stop.address
                snippet = snippetFor(state)
                setOnMarkerClickListener { _, _ ->
                    onStopClick(stop)
                    true
                }
            }
            dynamicOverlays += marker
        }

        mapView.overlays.addAll(dynamicOverlays)
        mapView.invalidate()
    }

    private fun stopIcon(state: StopState?, selected: Boolean): Drawable? {
        val drawable = ContextCompat.getDrawable(mapView.context, iconFor(state)) ?: return null
        return if (selected) drawable.scaled(mapView.context, 2f) else drawable
    }

    private fun Drawable.scaled(context: Context, factor: Float): Drawable {
        val sourceWidth = intrinsicWidth.coerceAtLeast(1)
        val sourceHeight = intrinsicHeight.coerceAtLeast(1)
        val bitmap = Bitmap.createBitmap(
            (sourceWidth * factor).toInt(),
            (sourceHeight * factor).toInt(),
            Bitmap.Config.ARGB_8888,
        )
        bitmap.density = context.resources.displayMetrics.densityDpi
        val canvas = Canvas(bitmap)
        setBounds(0, 0, bitmap.width, bitmap.height)
        draw(canvas)
        return BitmapDrawable(context.resources, bitmap)
    }

    private fun iconFor(state: StopState?): Int =
        when (state?.status) {
            StopStatus.ARRIVED -> R.drawable.ic_stop_arrived
            StopStatus.SOON -> R.drawable.ic_stop_soon
            else -> R.drawable.ic_stop_default
        }

    private fun snippetFor(state: StopState?): String {
        if (state == null) return "Нет данных о прибытии"
        return if (state.status == StopStatus.ARRIVED) {
            "Прибыла · стоянка до ${formatMinskTime(state.departure)}"
        } else {
            "${etaLabel(state)} · ${formatMinskTime(state.arrival)}"
        }
    }
}
