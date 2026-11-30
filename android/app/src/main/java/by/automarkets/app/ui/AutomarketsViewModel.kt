package by.automarkets.app.ui

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import by.automarkets.app.data.repository.AutomarketsRepository
import by.automarkets.app.domain.model.BoardEntry
import by.automarkets.app.domain.model.OrgColors
import by.automarkets.app.domain.model.OrgFilter
import by.automarkets.app.domain.model.Route
import by.automarkets.app.domain.model.Snapshot
import by.automarkets.app.domain.model.Stop
import by.automarkets.app.domain.model.Viewport
import by.automarkets.app.domain.schedule.MINSK_ZONE
import by.automarkets.app.domain.schedule.StopState
import by.automarkets.app.domain.schedule.StopStatus
import by.automarkets.app.domain.schedule.computeStopState
import by.automarkets.app.domain.schedule.minskNow
import by.automarkets.app.domain.schedule.parseServiceMinutes
import java.time.ZonedDateTime
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

data class UiState(
    val loading: Boolean = true,
    val refreshing: Boolean = false,
    val error: String? = null,
    val stops: List<Stop> = emptyList(),
    val routes: List<Route> = emptyList(),
    val states: Map<String, StopState> = emptyMap(),
    val board: List<BoardEntry> = emptyList(),
    val organizations: List<OrgFilter> = emptyList(),
    val visibleOrgs: Set<String> = emptySet(),
    val viewport: Viewport? = null,
    val selectedStop: Stop? = null,
    val lastUpdated: ZonedDateTime? = null,
)

class AutomarketsViewModel(
    private val repository: AutomarketsRepository = AutomarketsRepository(),
) : ViewModel() {
    private val _uiState = MutableStateFlow(UiState())
    val uiState: StateFlow<UiState> = _uiState.asStateFlow()

    private var refreshJob: Job? = null
    private var orgsInitialized = false

    init {
        refresh()
        startStateTicker()
        startPeriodicRefresh()
    }

    fun refresh() {
        if (refreshJob?.isActive == true) return

        _uiState.update { it.copy(refreshing = true, error = null) }
        refreshJob = viewModelScope.launch {
            try {
                applySnapshot(repository.load())
            } catch (error: CancellationException) {
                throw error
            } catch (error: Exception) {
                _uiState.update {
                    it.copy(
                        loading = false,
                        refreshing = false,
                        error = error.message ?: "Не удалось загрузить данные",
                    )
                }
            }
        }
    }

    fun onViewportChanged(viewport: Viewport) {
        val current = _uiState.value
        if (current.viewport == viewport) return

        _uiState.update {
            it.copy(
                viewport = viewport,
                board = buildBoard(it.stops, it.states, viewport, it.visibleOrgs),
            )
        }
    }

    fun toggleOrg(name: String) {
        _uiState.update { current ->
            val next = if (name in current.visibleOrgs) {
                current.visibleOrgs - name
            } else {
                current.visibleOrgs + name
            }
            current.copy(
                visibleOrgs = next,
                board = buildBoard(current.stops, current.states, current.viewport, next),
            )
        }
    }

    fun setAllOrgs(visible: Boolean) {
        _uiState.update { current ->
            val next = if (visible) {
                current.organizations.map { it.name }.toSet()
            } else {
                emptySet()
            }
            current.copy(
                visibleOrgs = next,
                board = buildBoard(current.stops, current.states, current.viewport, next),
            )
        }
    }

    fun selectStop(stop: Stop) {
        _uiState.update { it.copy(selectedStop = stop) }
    }

    fun clearSelection() {
        _uiState.update { it.copy(selectedStop = null) }
    }

    private fun applySnapshot(snapshot: Snapshot) {
        val organizations = snapshot.routes
            .groupingBy { it.organization }
            .eachCount()
            .map { (name, count) ->
                OrgFilter(
                    name = name,
                    count = count,
                    color = OrgColors.forOrg(name),
                )
            }
            .sortedBy { it.name }

        val previous = _uiState.value
        val allNames = organizations.map { it.name }.toSet()
        val visibleOrgs = if (!orgsInitialized) {
            allNames
        } else {
            val previousNames = previous.organizations.map { it.name }.toSet()
            val retained = previous.visibleOrgs.filter { it in allNames }.toSet()
            retained + (allNames - previousNames)
        }
        orgsInitialized = true

        val states = computeStates(snapshot.stops)
        val selectedStop = previous.selectedStop?.let { old ->
            snapshot.stops.firstOrNull { it.id == old.id }
        }

        _uiState.update {
            it.copy(
                loading = false,
                refreshing = false,
                error = null,
                stops = snapshot.stops,
                routes = snapshot.routes,
                states = states,
                board = buildBoard(snapshot.stops, states, it.viewport, visibleOrgs),
                organizations = organizations,
                visibleOrgs = visibleOrgs,
                selectedStop = selectedStop,
                lastUpdated = ZonedDateTime.now(MINSK_ZONE),
            )
        }
    }

    private fun startStateTicker() {
        viewModelScope.launch {
            while (isActive) {
                delay(1_000)
                val current = _uiState.value
                if (current.stops.isEmpty()) continue

                val states = computeStates(current.stops)
                _uiState.update {
                    it.copy(
                        states = states,
                        board = buildBoard(it.stops, states, it.viewport, it.visibleOrgs),
                    )
                }
            }
        }
    }

    private fun startPeriodicRefresh() {
        viewModelScope.launch {
            while (isActive) {
                delay(60_000)
                refresh()
            }
        }
    }

    private fun computeStates(stops: List<Stop>): Map<String, StopState> {
        val now = minskNow()
        val nowDateTime = ZonedDateTime.now(MINSK_ZONE)
        return stops.associate { stop ->
            stop.id to computeStopState(
                entries = stop.entries,
                serviceMinutes = parseServiceMinutes(stop.serviceText),
                now = now,
                nowDateTime = nowDateTime,
            )
        }
    }

    private fun buildBoard(
        stops: List<Stop>,
        states: Map<String, StopState>,
        viewport: Viewport?,
        visibleOrgs: Set<String>,
    ): List<BoardEntry> =
        stops.asSequence()
            .filter { stop ->
                stop.organizations.isEmpty() ||
                    stop.organizations.any { it in visibleOrgs }
            }
            .filter { stop ->
                viewport?.contains(stop.latitude, stop.longitude) ?: true
            }
            .mapNotNull { stop ->
                val state = states[stop.id] ?: return@mapNotNull null
                if (state.arrival == null) return@mapNotNull null
                if (state.status != StopStatus.ARRIVED && state.minutes == null) {
                    return@mapNotNull null
                }

                BoardEntry(
                    stop = stop,
                    state = state,
                    organization = stop.organizations.firstOrNull().orEmpty(),
                )
            }
            .sortedWith(
                compareByDescending<BoardEntry> { it.state.status == StopStatus.ARRIVED }
                    .thenBy {
                        if (it.state.status == StopStatus.ARRIVED) {
                            it.state.departure?.toInstant()?.toEpochMilli() ?: Long.MAX_VALUE
                        } else {
                            Long.MAX_VALUE
                        }
                    }
                    .thenBy { it.state.minutes ?: Int.MAX_VALUE }
                    .thenBy { it.stop.address },
            )
            .toList()
}
