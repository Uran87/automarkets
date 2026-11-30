package by.automarkets.app

import android.app.Application
import org.osmdroid.config.Configuration

class AutomarketsApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        Configuration.getInstance().apply {
            load(this@AutomarketsApplication, getSharedPreferences("osmdroid", MODE_PRIVATE))
            userAgentValue = packageName
        }
    }
}
