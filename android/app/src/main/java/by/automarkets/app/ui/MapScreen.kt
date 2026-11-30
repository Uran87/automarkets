package by.automarkets.app.ui

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AssistChip
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import by.automarkets.app.data.map.Basemap
import by.automarkets.app.data.map.MapConfig
import by.automarkets.app.data.map.tileSource
import by.automarkets.app.domain.model.BoardEntry
import by.automarkets.app.domain.model.OrgFilter
import by.automarkets.app.domain.model.Route
import by.automarkets.app.domain.model.Stop
import by.automarkets.app.domain.model.Viewport
import by.automarkets.app.domain.schedule.DAY_LABELS
import by.automarkets.app.domain.schedule.MINSK_ZONE
import by.automarkets.app.domain.schedule.StopState
import by.automarkets.app.domain.schedule.StopStatus
import by.automarkets.app.domain.schedule.etaLabel
import by.automarkets.app.domain.schedule.formatMinskTime
import by.automarkets.app.domain.schedule.minutesToHHMM
import java.time.ZonedDateTime
import kotlinx.coroutines.delay
import org.osmdroid.events.DelayedMapListener
import org.osmdroid.events.MapListener
import org.osmdroid.events.ScrollEvent
import org.osmdroid.events.ZoomEvent
import org.osmdroid.util.BoundingBox
import org.osmdroid.util.GeoPoint
import org.osmdroid.views.MapView
import org.osmdroid.views.overlay.CopyrightOverlay
import org.osmdroid.views.overlay.mylocation.GpsMyLocationProvider
import org.osmdroid.views.overlay.mylocation.MyLocationNewOverlay

private val ArrivedColor = Color(0xFF15803D)
private val SoonColor = Color(0xFFB45309)
private val MutedColor = Color(0xFF475569)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MapScreen(
    state: UiState,
    onRefresh: () -> Unit,
    onViewportChanged: (Viewport) -> Unit,
    onToggleOrg: (String) -> Unit,
    onSetAllOrgs: (Boolean) -> Unit,
    onSelectStop: (Stop) -> Unit,
    onClearSelection: () -> Unit,
) {
    val mapView = rememberMapView()
    val overlays = remember(mapView) { MapOverlayController(mapView) }
    val focusManager = LocalFocusManager.current

    var clock by remember { mutableStateOf("") }
    var searchQuery by rememberSaveable { mutableStateOf("") }
    var filterOpen by remember { mutableStateOf(false) }
    var routesOpen by remember { mutableStateOf(false) }
    var boardExpanded by rememberSaveable { mutableStateOf(true) }
    var selectedBasemap by remember { mutableStateOf(MapConfig.default) }

    val currentOnViewportChanged by rememberUpdatedState(onViewportChanged)
    val currentOnSelectStop by rememberUpdatedState(onSelectStop)

    val context = LocalContext.current
    var locationGranted by remember { mutableStateOf(context.hasLocationPermission()) }
    var locationOverlay by remember { mutableStateOf<MyLocationNewOverlay?>(null) }
    var centeredOnUser by remember { mutableStateOf(false) }

    fun centerOn(point: GeoPoint?) {
        if (point == null) return
        mapView.controller.animateTo(point)
        mapView.controller.setZoom(15.0)
        centeredOnUser = true
    }

    fun enableLocation() {
        if (!locationGranted) return

        val existing = locationOverlay
        if (existing == null) {
            val overlay = MyLocationNewOverlay(GpsMyLocationProvider(context), mapView)
            overlay.enableMyLocation()
            overlay.runOnFirstFix {
                mapView.post {
                    if (!centeredOnUser) {
                        centerOn(overlay.myLocation)
                    }
                }
            }
            mapView.overlays.add(overlay)
            locationOverlay = overlay
        } else {
            centerOn(existing.myLocation)
        }
    }

    val locationPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestMultiplePermissions(),
    ) { result ->
        val granted =
            result[Manifest.permission.ACCESS_FINE_LOCATION] == true ||
                result[Manifest.permission.ACCESS_COARSE_LOCATION] == true
        locationGranted = granted
        if (granted) enableLocation()
    }

    LaunchedEffect(Unit) {
        if (locationGranted) {
            enableLocation()
        } else {
            locationPermissionLauncher.launch(
                arrayOf(
                    Manifest.permission.ACCESS_FINE_LOCATION,
                    Manifest.permission.ACCESS_COARSE_LOCATION,
                ),
            )
        }
    }

    DisposableEffect(Unit) {
        onDispose {
            locationOverlay?.disableMyLocation()
        }
    }

    val focusStop: (Stop) -> Unit = { stop ->
        mapView.controller.animateTo(GeoPoint(stop.latitude, stop.longitude))
        mapView.controller.setZoom(14.0)
        currentOnSelectStop(stop)
    }

    LaunchedEffect(Unit) {
        while (true) {
            clock = formatMinskTime(ZonedDateTime.now(MINSK_ZONE))
            delay(1_000)
        }
    }

    DisposableEffect(mapView) {
        fun publishViewport() {
            val box = mapView.boundingBox ?: return
            currentOnViewportChanged(
                Viewport(
                    south = box.latSouth,
                    west = box.lonWest,
                    north = box.latNorth,
                    east = box.lonEast,
                ),
            )
        }

        val listener = object : MapListener {
            override fun onScroll(event: ScrollEvent?): Boolean {
                publishViewport()
                return false
            }

            override fun onZoom(event: ZoomEvent?): Boolean {
                publishViewport()
                return false
            }
        }
        val delayed = DelayedMapListener(listener, 250)
        mapView.addMapListener(delayed)
        mapView.post { publishViewport() }

        onDispose {
            mapView.removeMapListener(delayed)
        }
    }

    val statusKey = state.states.values.map { it.status }
    LaunchedEffect(mapView, state.routes, state.stops, state.visibleOrgs, statusKey) {
        overlays.render(
            routes = state.routes,
            stops = state.stops,
            states = state.states,
            visibleOrgs = state.visibleOrgs,
            onStopClick = focusStop,
        )
    }

    val searchResults = remember(searchQuery, state.stops) {
        if (searchQuery.length < 2) {
            emptyList()
        } else {
            state.stops
                .filter { it.address.contains(searchQuery, ignoreCase = true) }
                .take(8)
        }
    }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        topBar = {
            MapTopBar(
                clock = clock,
                refreshing = state.refreshing,
                onRefresh = onRefresh,
                query = searchQuery,
                onQueryChange = { searchQuery = it },
                visibleCount = state.visibleOrgs.size,
                totalOrgs = state.organizations.size,
                onFilterClick = { filterOpen = true },
                onRoutesClick = { routesOpen = true },
                onLocationClick = {
                    if (locationGranted) {
                        enableLocation()
                    } else {
                        locationPermissionLauncher.launch(
                            arrayOf(
                                Manifest.permission.ACCESS_FINE_LOCATION,
                                Manifest.permission.ACCESS_COARSE_LOCATION,
                            ),
                        )
                    }
                },
                basemap = selectedBasemap,
                onBasemapSelected = { basemap ->
                    selectedBasemap = basemap
                    mapView.setTileSource(basemap.tileSource())
                },
            )
        },
    ) { padding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding),
        ) {
            AndroidView(
                factory = { mapView },
                modifier = Modifier.fillMaxSize(),
            )

            if (state.loading) {
                Column(
                    modifier = Modifier.align(Alignment.Center),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    CircularProgressIndicator()
                    Text(
                        text = "Загружаем данные сервиса…",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }

            if (searchQuery.length >= 2) {
                SearchResultsCard(
                    query = searchQuery,
                    results = searchResults,
                    onSelect = { stop ->
                        focusManager.clearFocus()
                        searchQuery = ""
                        focusStop(stop)
                    },
                    modifier = Modifier
                        .align(Alignment.TopCenter)
                        .padding(8.dp),
                )
            }

            state.error?.let { message ->
                ErrorBanner(
                    message = message,
                    onRetry = onRefresh,
                    modifier = Modifier
                        .align(Alignment.TopCenter)
                        .padding(12.dp),
                )
            }

            ArrivalsCard(
                board = state.board,
                lastUpdated = state.lastUpdated,
                expanded = boardExpanded,
                onToggleExpanded = { boardExpanded = !boardExpanded },
                onSelect = focusStop,
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .navigationBarsPadding(),
            )
        }
    }

    if (filterOpen) {
        OrgFilterSheet(
            organizations = state.organizations,
            visibleOrgs = state.visibleOrgs,
            onToggle = onToggleOrg,
            onShowAll = { onSetAllOrgs(true) },
            onHideAll = { onSetAllOrgs(false) },
            onDismiss = { filterOpen = false },
        )
    }

    if (routesOpen) {
        RoutesSheet(
            routes = state.routes,
            onSelect = { route ->
                fitRoute(mapView, route)
                routesOpen = false
            },
            onDismiss = { routesOpen = false },
        )
    }

    state.selectedStop?.let { stop ->
        StopDetailsSheet(
            stop = stop,
            state = state.states[stop.id],
            onDismiss = onClearSelection,
        )
    }
}

@Composable
private fun MapTopBar(
    clock: String,
    refreshing: Boolean,
    onRefresh: () -> Unit,
    query: String,
    onQueryChange: (String) -> Unit,
    visibleCount: Int,
    totalOrgs: Int,
    onFilterClick: () -> Unit,
    onRoutesClick: () -> Unit,
    onLocationClick: () -> Unit,
    basemap: Basemap,
    onBasemapSelected: (Basemap) -> Unit,
) {
    var basemapMenu by remember { mutableStateOf(false) }

    Surface(
        color = MaterialTheme.colorScheme.surface.copy(alpha = 0.97f),
        shadowElevation = 3.dp,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .statusBarsPadding()
                .padding(horizontal = 12.dp, vertical = 8.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Автолавки",
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold,
                    )
                    Text(
                        text = "Маршруты и остановки",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }

                if (refreshing) {
                    CircularProgressIndicator(
                        modifier = Modifier.size(18.dp),
                        strokeWidth = 2.dp,
                    )
                    Spacer(Modifier.width(8.dp))
                }

                Text(
                    text = clock,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold,
                )
                TextButton(onClick = onRefresh) {
                    Text("Обновить")
                }
            }

            Spacer(Modifier.size(4.dp))

            OutlinedTextField(
                value = query,
                onValueChange = onQueryChange,
                modifier = Modifier.fillMaxWidth(),
                placeholder = { Text("Поиск остановки") },
                singleLine = true,
                textStyle = MaterialTheme.typography.bodySmall,
            )

            Spacer(Modifier.size(6.dp))

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                AssistChip(
                    onClick = onFilterClick,
                    label = { Text("Фильтр $visibleCount/$totalOrgs") },
                )
                AssistChip(
                    onClick = onRoutesClick,
                    label = { Text("Маршруты") },
                )
                AssistChip(
                    onClick = onLocationClick,
                    label = { Text("Я на карте") },
                )
                Box {
                    AssistChip(
                        onClick = { basemapMenu = true },
                        label = {
                            Text(
                                text = basemap.title,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        },
                    )
                    DropdownMenu(
                        expanded = basemapMenu,
                        onDismissRequest = { basemapMenu = false },
                    ) {
                        MapConfig.basemaps.forEach { item ->
                            DropdownMenuItem(
                                text = { Text(item.title) },
                                onClick = {
                                    basemapMenu = false
                                    onBasemapSelected(item)
                                },
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun ErrorBanner(
    message: String,
    onRetry: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Card(
        modifier = modifier.fillMaxWidth(),
        colors = CardDefaults.cardColors(
            containerColor = MaterialTheme.colorScheme.errorContainer,
        ),
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = message,
                modifier = Modifier.weight(1f),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onErrorContainer,
            )
            TextButton(onClick = onRetry) {
                Text("Повторить")
            }
        }
    }
}

@Composable
private fun SearchResultsCard(
    query: String,
    results: List<Stop>,
    onSelect: (Stop) -> Unit,
    modifier: Modifier = Modifier,
) {
    Card(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(12.dp),
        colors = CardDefaults.cardColors(
            containerColor = MaterialTheme.colorScheme.surface.copy(alpha = 0.98f),
        ),
        elevation = CardDefaults.cardElevation(defaultElevation = 8.dp),
    ) {
        if (results.isEmpty()) {
            Text(
                text = "По запросу «$query» ничего не найдено",
                modifier = Modifier.padding(14.dp),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        } else {
            LazyColumn(modifier = Modifier.heightIn(max = 260.dp)) {
                items(results, key = { it.id }) { stop ->
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { onSelect(stop) }
                            .padding(horizontal = 14.dp, vertical = 10.dp),
                    ) {
                        Text(
                            text = stop.address,
                            style = MaterialTheme.typography.bodyMedium,
                            fontWeight = FontWeight.SemiBold,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis,
                        )
                        Text(
                            text = stop.organizations.firstOrNull() ?: "Автолавка",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                    HorizontalDivider()
                }
            }
        }
    }
}

@Composable
private fun ArrivalsCard(
    board: List<BoardEntry>,
    lastUpdated: ZonedDateTime?,
    expanded: Boolean,
    onToggleExpanded: () -> Unit,
    onSelect: (Stop) -> Unit,
    modifier: Modifier = Modifier,
) {
    Card(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp, vertical = 8.dp),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(
            containerColor = MaterialTheme.colorScheme.surface.copy(alpha = 0.97f),
        ),
        elevation = CardDefaults.cardElevation(defaultElevation = 6.dp),
    ) {
        Column(modifier = Modifier.padding(12.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = "Онлайн-табло",
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Bold,
                )
                Spacer(Modifier.weight(1f))
                Text(
                    text = board.size.toString(),
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.primary,
                )
                Spacer(Modifier.width(8.dp))
                TextButton(onClick = onToggleExpanded) {
                    Text(if (expanded) "Свернуть" else "Развернуть")
                }
            }
            Text(
                text = if (lastUpdated == null) {
                    "В области карты · обновление каждую секунду"
                } else {
                    "В области карты · обновлено ${formatMinskTime(lastUpdated)}"
                },
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            HorizontalDivider(modifier = Modifier.padding(vertical = 8.dp))

            if (board.isEmpty()) {
                Text(
                    text = "В области карты нет остановок с автолавкой или ожидаемым прибытием.",
                    modifier = Modifier.padding(vertical = 12.dp),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            } else if (!expanded) {
                BoardRow(entry = board.first(), onClick = { onSelect(board.first().stop) })
                if (board.size > 1) {
                    Text(
                        text = "Ещё ${board.size - 1} остановок в области карты",
                        modifier = Modifier.padding(start = 4.dp, top = 4.dp),
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            } else {
                LazyColumn(
                    modifier = Modifier.heightIn(max = 220.dp),
                    verticalArrangement = Arrangement.spacedBy(2.dp),
                ) {
                    items(
                        items = board.take(10),
                        key = { it.stop.id },
                    ) { entry ->
                        BoardRow(entry = entry, onClick = { onSelect(entry.stop) })
                    }
                }
            }
        }
    }
}

@Composable
private fun BoardRow(
    entry: BoardEntry,
    onClick: () -> Unit,
) {
    val etaColor = when (entry.state.status) {
        StopStatus.ARRIVED -> ArrivedColor
        StopStatus.SOON -> SoonColor
        StopStatus.LATER -> MutedColor
    }

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(8.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 4.dp, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            text = etaLabel(entry.state),
            modifier = Modifier.width(62.dp),
            style = MaterialTheme.typography.labelLarge,
            fontWeight = FontWeight.Bold,
            color = etaColor,
        )
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = entry.stop.address,
                style = MaterialTheme.typography.bodySmall,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
            Text(
                text = entry.organization.ifBlank { "Автолавка" },
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
        Spacer(Modifier.width(8.dp))
        Text(
            text = formatMinskTime(entry.state.arrival),
            style = MaterialTheme.typography.labelMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun StopDetailsSheet(
    stop: Stop,
    state: StopState?,
    onDismiss: () -> Unit,
) {
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp),
        ) {
            Text(
                text = stop.address,
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.Bold,
            )
            Text(
                text = stop.organizations.joinToString(" · ").ifBlank { "Автолавка" },
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )

            Spacer(Modifier.size(12.dp))
            StatusBadge(state)

            state?.arrival?.let {
                Spacer(Modifier.size(8.dp))
                Text(
                    text = "Прибытие: ${formatMinskTime(it)}",
                    style = MaterialTheme.typography.bodyMedium,
                )
            }
            state?.departure?.let {
                Text(
                    text = "Стоянка до: ${formatMinskTime(it)}",
                    style = MaterialTheme.typography.bodyMedium,
                )
            }

            HorizontalDivider(modifier = Modifier.padding(vertical = 16.dp))

            Text(
                text = "Расписание",
                style = MaterialTheme.typography.labelLarge,
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Spacer(Modifier.size(6.dp))

            if (stop.entries.isEmpty()) {
                Text(
                    text = "Расписание не указано",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            } else {
                stop.entries
                    .sortedWith(compareBy({ it.day }, { it.start }))
                    .forEach { entry ->
                        Column(modifier = Modifier.padding(vertical = 6.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(
                                    text = DAY_LABELS[entry.day],
                                    modifier = Modifier.weight(1f),
                                    style = MaterialTheme.typography.bodyMedium,
                                    fontWeight = FontWeight.SemiBold,
                                )
                                Text(
                                    text = "${minutesToHHMM(entry.start)}–${minutesToHHMM(entry.end)}",
                                    style = MaterialTheme.typography.labelMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                            if (entry.org.isNotBlank()) {
                                Text(
                                    text = entry.org,
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                        }
                        HorizontalDivider()
                    }
            }
        }
    }
}

@Composable
private fun StatusBadge(state: StopState?) {
    val label: String
    val color: Color

    when {
        state == null -> {
            label = "Нет данных"
            color = MutedColor
        }
        state.status == StopStatus.ARRIVED -> {
            label = "Прибыла"
            color = ArrivedColor
        }
        state.status == StopStatus.SOON -> {
            label = "Прибудет через ${state.minutes ?: 0} мин"
            color = SoonColor
        }
        else -> {
            label = "Ожидается"
            color = MutedColor
        }
    }

    Surface(
        color = color.copy(alpha = 0.12f),
        contentColor = color,
        shape = RoundedCornerShape(999.dp),
    ) {
        Text(
            text = label,
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
            style = MaterialTheme.typography.labelLarge,
            fontWeight = FontWeight.Bold,
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun OrgFilterSheet(
    organizations: List<OrgFilter>,
    visibleOrgs: Set<String>,
    onToggle: (String) -> Unit,
    onShowAll: () -> Unit,
    onHideAll: () -> Unit,
    onDismiss: () -> Unit,
) {
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
    ) {
        Column(modifier = Modifier.padding(horizontal = 16.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = "Организации",
                    modifier = Modifier.weight(1f),
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                )
                TextButton(onClick = onShowAll) { Text("Все") }
                TextButton(onClick = onHideAll) { Text("Скрыть") }
            }

            LazyColumn(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(max = 480.dp),
            ) {
                items(organizations, key = { it.name }) { org ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { onToggle(org.name) }
                            .padding(vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Checkbox(
                            checked = org.name in visibleOrgs,
                            onCheckedChange = null,
                        )
                        Box(
                            modifier = Modifier
                                .size(8.dp)
                                .background(Color(org.color), CircleShape),
                        )
                        Spacer(Modifier.width(8.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = org.name,
                                style = MaterialTheme.typography.bodyMedium,
                            )
                            Text(
                                text = "${org.count} маршрутов",
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                    }
                }
            }
            Spacer(Modifier.size(24.dp))
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun RoutesSheet(
    routes: List<Route>,
    onSelect: (Route) -> Unit,
    onDismiss: () -> Unit,
) {
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
    ) {
        Column(modifier = Modifier.padding(horizontal = 16.dp)) {
            Text(
                text = "Маршруты",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold,
            )
            Spacer(Modifier.size(8.dp))
            LazyColumn(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(max = 560.dp),
            ) {
                items(routes, key = { it.id }) { route ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(8.dp))
                            .clickable { onSelect(route) }
                            .padding(vertical = 8.dp, horizontal = 4.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Box(
                            modifier = Modifier
                                .width(4.dp)
                                .size(width = 4.dp, height = 28.dp)
                                .background(Color(route.color), RoundedCornerShape(2.dp)),
                        )
                        Spacer(Modifier.width(10.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "Маршрут ${route.number.ifBlank { "б/н" }}",
                                style = MaterialTheme.typography.bodyMedium,
                                fontWeight = FontWeight.SemiBold,
                            )
                            Text(
                                text = route.organization,
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                    }
                    HorizontalDivider()
                }
            }
            Spacer(Modifier.size(24.dp))
        }
    }
}

private fun fitRoute(mapView: MapView, route: Route) {
    val points = route.paths.flatten().map { GeoPoint(it.latitude, it.longitude) }
    if (points.isEmpty()) return
    mapView.zoomToBoundingBox(BoundingBox.fromGeoPoints(points), true, 80)
}

private fun Context.hasLocationPermission(): Boolean =
    ContextCompat.checkSelfPermission(
        this,
        Manifest.permission.ACCESS_FINE_LOCATION,
    ) == PackageManager.PERMISSION_GRANTED ||
        ContextCompat.checkSelfPermission(
            this,
            Manifest.permission.ACCESS_COARSE_LOCATION,
        ) == PackageManager.PERMISSION_GRANTED

@Composable
private fun rememberMapView(): MapView {
    val context = LocalContext.current
    val lifecycle = LocalLifecycleOwner.current.lifecycle

    val mapView = remember {
        MapView(context).apply {
            setTileSource(MapConfig.default.tileSource())
            setMultiTouchControls(true)
            setUseDataConnection(true)
            controller.setZoom(9.5)
            controller.setCenter(GeoPoint(53.48, 30.233))
            overlays.add(CopyrightOverlay(context))
        }
    }

    DisposableEffect(lifecycle, mapView) {
        val observer = LifecycleEventObserver { _, event ->
            when (event) {
                Lifecycle.Event.ON_RESUME -> mapView.onResume()
                Lifecycle.Event.ON_PAUSE -> mapView.onPause()
                else -> Unit
            }
        }
        lifecycle.addObserver(observer)
        if (lifecycle.currentState.isAtLeast(Lifecycle.State.RESUMED)) {
            mapView.onResume()
        }

        onDispose {
            lifecycle.removeObserver(observer)
            mapView.onPause()
            mapView.onDetach()
        }
    }

    return mapView
}
