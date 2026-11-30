package by.automarkets.app.domain.model

import kotlin.math.abs

/** Цвета организаций из стиля исходного сервиса. */
object OrgColors {
    private val known = mapOf(
        "ИП Кузьменков А.А." to 0xFF4FAA3A.toInt(),
        "Могилевское районное потребительское общество" to 0xFF6745CE.toInt(),
        "ОАО \"Булочно-кондитерская компания \"Домочай\"" to 0xFFC8454C.toInt(),
        "РУП Белпочта" to 0xFF0E9AA6.toInt(),
    )

    private val fallback = intArrayOf(
        0xFF2563EB.toInt(),
        0xFFDB2777.toInt(),
        0xFFEA580C.toInt(),
        0xFF0D9488.toInt(),
        0xFF7C3AED.toInt(),
        0xFFCA8A04.toInt(),
    )

    fun forOrg(org: String?): Int {
        if (org.isNullOrBlank()) return 0xFF64748B.toInt()
        known[org]?.let { return it }
        return fallback[abs(org.hashCode()) % fallback.size]
    }
}
