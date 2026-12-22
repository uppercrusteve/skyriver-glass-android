package com.skyriver.glass

import android.content.Context
import org.json.JSONObject

/**
 * Runtime configuration, loaded from `assets/app.config.json`.
 *
 * Everything that varies between wrapped sites lives in that JSON file so the
 * shell can be reused without touching Kotlin code.
 */
data class GlassConfig(
    val startUrl: String,
    val allowedHosts: Set<String>,
    val stripWebViewMarker: Boolean,
    val userAgentAppend: String,
    val toolbarAutoHide: Boolean,
    val pullToRefresh: Boolean,
    val externalLinks: String,       // "customtab" | "browser" | "webview"
    val themeChallengePage: Boolean, // restyle the Cloudflare interstitial background
    val frameTurnstile: Boolean,     // glass frame around in-page Turnstile widgets
    val desktopMode: Boolean,        // load with a desktop user agent / wide viewport
    val localApp: Boolean,           // load the bundled HTML app instead of a remote site
) {
    val effectiveStartUrl: String
        get() = if (localApp) LOCAL_APP_URL else startUrl

    fun isAllowedHost(host: String?): Boolean {
        if (host.isNullOrBlank()) return false
        val h = host.lowercase()
        return allowedHosts.any { h == it || h.endsWith(".$it") }
    }

    companion object {
        fun load(context: Context): GlassConfig {
            val raw = runCatching {
                context.assets.open("app.config.json").bufferedReader().use { it.readText() }
            }.getOrNull()
            val json = runCatching { JSONObject(raw ?: "{}") }.getOrNull() ?: JSONObject()

            fun bool(key: String, def: Boolean) =
                if (json.has(key) && !json.isNull(key)) json.optBoolean(key, def) else def

            fun str(key: String, def: String) = json.optString(key, def)?.takeIf { it.isNotBlank() } ?: def

            val hosts = buildSet {
                hostsFrom(json.optJSONArray("allowedHosts")) { add(it) }
                if (isEmpty()) hostsFrom(str("startUrl", DEFAULT_URL)) { add(it) }
            }
            return GlassConfig(
                startUrl = str("startUrl", DEFAULT_URL),
                allowedHosts = hosts,
                stripWebViewMarker = bool("stripWebViewMarker", true),
                userAgentAppend = json.optString("userAgentAppend", "") ?: "",
                toolbarAutoHide = bool("toolbarAutoHide", true),
                pullToRefresh = bool("pullToRefresh", true),
                externalLinks = str("externalLinks", "customtab"),
                themeChallengePage = bool("themeChallengePage", true),
                frameTurnstile = bool("frameTurnstile", true),
                desktopMode = bool("desktopMode", false),
                localApp = bool("localApp", false),
            )
        }

        private fun hostsFrom(arr: org.json.JSONArray?, add: (String) -> Unit) {
            arr ?: return
            for (i in 0 until arr.length()) {
                val v = arr.optString(i)?.trim()?.lowercase()
                if (!v.isNullOrEmpty()) add(v)
            }
        }

        private fun hostsFrom(url: String, add: (String) -> Unit) {
            runCatching { java.net.URI(url).host?.lowercase() }.getOrNull()?.let { add(it) }
        }

        const val DEFAULT_URL = "https://skyriver.icu/index/index.php"
        const val LOCAL_APP_URL = "file:///android_asset/app/index.html"
    }
}
