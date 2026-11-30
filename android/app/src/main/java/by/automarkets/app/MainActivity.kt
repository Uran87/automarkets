package by.automarkets.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import by.automarkets.app.ui.AutomarketsApp
import by.automarkets.app.ui.theme.AutomarketsTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            AutomarketsTheme {
                AutomarketsApp()
            }
        }
    }
}
