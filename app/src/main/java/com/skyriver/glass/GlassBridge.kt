package com.skyriver.glass

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.view.HapticFeedbackConstants
import android.webkit.JavascriptInterface
import android.webkit.WebView
import org.json.JSONObject

/**
 * The only surface the injected glass layer uses to talk to the native shell.
 *
 * Security note: objects added with `addJavascriptInterface` are visible to every
 * frame loaded in the WebView, including third-party iframes. Therefore this
 * bridge exposes only harmless UI actions and validates every argument.
 */
class GlassBridge(
    private val context: Context,
    private val webView: WebView,
    private val config: GlassConfig,
    private val callbacks: Callbacks,
) {
    interface Callbacks {
        fun onShare()
        fun onOpenExternal(url: Uri)
        fun onHome()
        fun onToast(message: String)
        fun onOpenService(route: String, title: String)
        fun onLoginSite(user: String, pass: String)
        fun onCheckSite()
        fun onSetSiteAccount(user: String, pass: String, auto: Boolean)
        fun onBarTheme(dark: Boolean)
    }

    private val main = Handler(Looper.getMainLooper())

    @JavascriptInterface
    fun back() = main.post { if (webView.canGoBack()) webView.goBack() else callbacks.onHome() }

    @JavascriptInterface
    fun forward() = main.post { if (webView.canGoForward()) webView.goForward() }

    @JavascriptInterface
    fun reload() = main.post { webView.reload() }

    @JavascriptInterface
    fun stop() = main.post { webView.stopLoading() }

    @JavascriptInterface
    fun home() = main.post { callbacks.onHome() }

    /** Load an http(s) URL of a wrapped host inside the shell (used by the error page's retry). */
    @JavascriptInterface
    fun openUrl(url: String?) {
        val uri = parseHttpUrl(url) ?: return
        if (!config.isAllowedHost(uri.host)) return
        main.post { webView.loadUrl(uri.toString()) }
    }

    @JavascriptInterface
    fun share() = main.post { callbacks.onShare() }

    /** Open a 乐跑 / 学习强国 service page in the dedicated in-app browser. */
    @JavascriptInterface
    fun openService(route: String?, title: String?) {
        val safe = (route ?: "index").trim().take(80)
        if (!safe.matches(Regex("[A-Za-z0-9_./-]+"))) return
        val label = (title ?: "天河服务").trim().take(40)
        main.post { callbacks.onOpenService(safe, label) }
    }

    @JavascriptInterface
    fun loginSite(user: String?, pass: String?) {
        val u = (user ?: "").trim().take(80)
        val p = (pass ?: "").take(120)
        main.post { callbacks.onLoginSite(u, p) }
    }

    @JavascriptInterface
    fun checkSite() = main.post { callbacks.onCheckSite() }

    /** Keep status/navigation bar icons readable while the local app theme changes. */
    @JavascriptInterface
    fun setBarTheme(dark: Boolean) = main.post { callbacks.onBarTheme(dark) }

    @JavascriptInterface
    fun setSiteAccount(user: String?, pass: String?, auto: Boolean) {
        val u = (user ?: "").trim().take(80)
        val p = (pass ?: "").take(120)
        main.post { callbacks.onSetSiteAccount(u, p, auto) }
    }

    @JavascriptInterface
    fun copy(text: String?) {
        val safe = (text ?: "").take(2000)
        main.post {
            val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            cm.setPrimaryClip(ClipData.newPlainText("glass", safe))
            callbacks.onToast("已复制")
        }
    }

    @JavascriptInterface
    fun openExternal(url: String?) {
        val uri = parseHttpUrl(url) ?: return
        main.post { callbacks.onOpenExternal(uri) }
    }

    /** Light haptic feedback for overlay button presses. */
    @JavascriptInterface
    fun haptic(strong: Boolean) {
        main.post {
            val constant = if (strong) {
                if (android.os.Build.VERSION.SDK_INT >= 30) HapticFeedbackConstants.CONFIRM
                else HapticFeedbackConstants.VIRTUAL_KEY
            } else HapticFeedbackConstants.CLOCK_TICK
            webView.performHapticFeedback(constant)
        }
    }

    @JavascriptInterface
    fun getState(): String {
        val canBack = webView.canGoBack()
        val canForward = webView.canGoForward()
        return JSONObject()
            .put("canGoBack", canBack)
            .put("canGoForward", canForward)
            .put("versionName", BuildConfig.VERSION_NAME)
            .toString()
    }

    private fun parseHttpUrl(raw: String?): Uri? {
        val s = raw?.trim()?.take(4096) ?: return null
        val uri = runCatching { Uri.parse(s) }.getOrNull() ?: return null
        val scheme = uri.scheme?.lowercase()
        if (scheme != "http" && scheme != "https") return null
        if (uri.host.isNullOrBlank()) return null
        return uri
    }

    companion object {
        const val NAME = "GlassBridge"
        const val MAX_URL = 4096
    }
}
