package by.automarkets.app.data.api

import by.automarkets.app.BuildConfig
import java.io.IOException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.json.Json
import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.OkHttpClient
import okhttp3.Request

/** Клиент ArcGIS MapServer с пагинацией по resultOffset. */
class ArcgisApi(
    private val client: OkHttpClient = OkHttpClient(),
    private val baseUrl: HttpUrl = BuildConfig.SERVICE_URL.toHttpUrl(),
    private val json: Json = Json {
        ignoreUnknownKeys = true
        isLenient = true
    },
) {
    suspend fun fetchStops(): List<StopFeature> = queryAll(0)

    suspend fun fetchRoutes(): List<RouteFeature> = queryAll(1)

    private suspend inline fun <reified F> queryAll(layerId: Int): List<F> =
        withContext(Dispatchers.IO) {
            val features = mutableListOf<F>()
            var offset = 0
            var done = false

            while (!done) {
                val url = baseUrl.newBuilder()
                    .addPathSegment(layerId.toString())
                    .addPathSegment("query")
                    .addQueryParameter("where", "1=1")
                    .addQueryParameter("outFields", "*")
                    .addQueryParameter("returnGeometry", "true")
                    .addQueryParameter("outSR", "4326")
                    .addQueryParameter("f", "json")
                    .addQueryParameter("resultOffset", offset.toString())
                    .addQueryParameter("resultRecordCount", "1000")
                    .build()

                val request = Request.Builder()
                    .url(url)
                    .header("Accept", "application/json")
                    .build()

                client.newCall(request).execute().use { response ->
                    if (!response.isSuccessful) {
                        throw IOException("Сервис вернул HTTP ${response.code}")
                    }

                    val body = response.body?.string()
                        ?: throw IOException("Пустой ответ сервиса")

                    val parsed = json.decodeFromString<ArcgisResponse<F>>(body)
                    parsed.error?.message?.let { throw IOException(it) }

                    features += parsed.features
                    if (!parsed.exceededTransferLimit || parsed.features.isEmpty()) {
                        done = true
                    } else {
                        offset += parsed.features.size
                    }
                }
            }

            features.toList()
        }
}
