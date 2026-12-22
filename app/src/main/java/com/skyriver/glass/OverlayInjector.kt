package com.skyriver.glass

import android.content.Context
import android.webkit.WebView
import org.json.JSONArray
import org.json.JSONObject

/**
 * Injects the liquid-glass layer (assets/glass/overlay.css + overlay.js) into
 * the page that is currently loaded in the WebView.
 *
 * Injection is additive only: the overlay creates its own nodes and never
 * touches nodes that belong to the page. The JS is evaluated directly through
 * `evaluateJavascript` (not subject to page CSP) and the CSS is installed via a
 * constructed style sheet (also not subject to page CSP) with a <style> fallback.
 */
class OverlayInjector(context: Context, private val webView: WebView, private val config: GlassConfig) {

    private val overlayJs: String = context.assets.readUtf8("glass/overlay.js")
    private val overlayCss: String = context.assets.readUtf8("glass/overlay.css")
    private val configJson: String = JSONObject()
        .put("startUrl", config.startUrl)
        .put("allowedHosts", JSONArray(config.allowedHosts.toList()))
        .put("toolbarAutoHide", config.toolbarAutoHide)
        .put("themeChallengePage", config.themeChallengePage)
        .put("frameTurnstile", config.frameTurnstile)
        .put("versionName", BuildConfig.VERSION_NAME)
        .toString()

    private val bootScript: String = (
        "window.__glass && typeof window.__glass.boot === 'function' && " +
            "window.__glass.boot(${JSONObject.quote(overlayCss)}, ${JSONObject.quote(configJson)});"
        )

    /** (Re)install the overlay. Safe to call on every page load. */
    fun inject() {
        if (config.localApp) return // the bundled app ships its own glass UI
        webView.evaluateJavascript("(function(){\n$overlayJs\n})()", null)
        webView.evaluateJavascript(bootScript, null)
    }

    /** Evaluate a small command against the overlay, e.g. progress updates. */
    fun exec(script: String) {
        webView.evaluateJavascript("window.__glass && (function(){ try { $script } catch (e) {} })();", null)
    }

    private fun android.content.res.AssetManager.readUtf8(path: String): String =
        open(path).bufferedReader(Charsets.UTF_8).use { it.readText() }
}
