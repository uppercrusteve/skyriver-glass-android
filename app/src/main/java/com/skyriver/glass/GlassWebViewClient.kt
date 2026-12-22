package com.skyriver.glass

import android.annotation.SuppressLint
import android.graphics.Bitmap
import android.net.Uri
import android.net.http.SslError
import android.webkit.SslErrorHandler
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import java.net.URLEncoder

/**
 * Navigation policy:
 *  - allowed hosts load inside the shell;
 *  - other http(s) links open in a Custom Tab / browser (configurable);
 *  - main-frame failures show a glass-styled error page that keeps the failing URL in history.
 */
class GlassWebViewClient(
    private val activity: MainActivity,
    private val config: GlassConfig,
    private val injector: OverlayInjector,
) : WebViewClient() {

    @SuppressLint("WebViewClientOnReceivedSslError")
    override fun onReceivedSslError(view: WebView, handler: SslErrorHandler, error: SslError) {
        // Never bypass certificate problems.
        handler.cancel()
    }

    override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
        if (!request.isForMainFrame) return false
        return activity.handleNavigation(request.url, config)
    }

    @Deprecated("Deprecated in Java")
    override fun shouldOverrideUrlLoading(view: WebView, url: String?): Boolean {
        url ?: return false
        return activity.handleNavigation(Uri.parse(url), config)
    }

    override fun onPageStarted(view: WebView, url: String?, favicon: Bitmap?) {
        activity.onPageStarted(url)
    }

    override fun onPageFinished(view: WebView, url: String?) {
        injector.inject()
        activity.onPageFinished(url)
    }

    override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
        if (!request.isForMainFrame) return
        showErrorPage(view, request.url.toString(), error.errorCode, error.description?.toString() ?: "")
    }

    override fun onReceivedHttpError(view: WebView, request: WebResourceRequest, response: WebResourceResponse) {
        if (!request.isForMainFrame) return
        val code = response.statusCode
        if (code in 500..599 && code != 503) {
            // 503 is also used by Cloudflare while a challenge is being prepared; leave it alone.
            showErrorPage(view, request.url.toString(), code, "HTTP $code")
        }
    }

    private fun showErrorPage(view: WebView, url: String, code: Int, message: String) {
        if (url.startsWith(ERROR_DATA_PREFIX)) return
        val html = activity.assets.open("glass/error.html").bufferedReader(Charsets.UTF_8).use { it.readText() }
        val filled = html
            .replace("__ERROR_CODE__", code.toString())
            .replace("__ERROR_MSG__", escapeHtml(message))
            .replace("__URL__", escapeHtml(url))
            .replace("__URL_ENC__", URLEncoder.encode(url, "UTF-8"))
        // Keep the failing URL as the history entry so "back" and "retry" behave naturally.
        view.loadDataWithBaseURL(url, filled, "text/html", "UTF-8", url)
        // onPageFinished will fire for the error page and inject the glass layer there too.
    }

    private fun escapeHtml(s: String) = s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;")

    companion object {
        const val ERROR_DATA_PREFIX = "data:text/html"
    }
}
