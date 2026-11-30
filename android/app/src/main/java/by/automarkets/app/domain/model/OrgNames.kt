package by.automarkets.app.domain.model

/** Приводит название организации к виду для сравнения. */
fun normalizeOrg(name: String?): String =
    name.orEmpty()
        .lowercase()
        .replace(Regex("[«»\"“”'’`]"), "")
        .replace(Regex("\\s+"), " ")
        .trim()
