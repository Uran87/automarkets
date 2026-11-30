package by.automarkets.app.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

private val LightColors = lightColorScheme(
    primary = Color(0xFF4590C9),
    onPrimary = Color.White,
    primaryContainer = Color(0xFFD7EAF7),
    onPrimaryContainer = Color(0xFF0C2A40),
    secondary = Color(0xFF16A34A),
    onSecondary = Color.White,
    background = Color(0xFFEEF2F7),
    onBackground = Color(0xFF0F172A),
    surface = Color(0xFFF3F3F3),
    onSurface = Color(0xFF0F172A),
    surfaceVariant = Color(0xFFE9E9E9),
    onSurfaceVariant = Color(0xFF475569),
    outline = Color(0xFFC9C9C9),
    error = Color(0xFFB42318),
)

@Composable
fun AutomarketsTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = LightColors,
        content = content,
    )
}
