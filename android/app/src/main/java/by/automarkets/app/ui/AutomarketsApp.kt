package by.automarkets.app.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel

@Composable
fun AutomarketsApp(vm: AutomarketsViewModel = viewModel()) {
    val state by vm.uiState.collectAsStateWithLifecycle()

    MapScreen(
        state = state,
        onRefresh = vm::refresh,
        onViewportChanged = vm::onViewportChanged,
        onToggleOrg = vm::toggleOrg,
        onSetAllOrgs = vm::setAllOrgs,
        onSelectStop = vm::selectStop,
        onClearSelection = vm::clearSelection,
    )
}
