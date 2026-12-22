package com.skyriver.glass

import android.annotation.SuppressLint
import android.content.Intent
import android.net.Uri
import android.os.Message
import android.view.View
import android.webkit.ConsoleMessage
import android.webkit.GeolocationPermissions
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebView

/**
 * Handles page progress, full-screen video and `<input type="file">` choosers.
 */
class GlassWebChrome(private val activity: MainActivity) : WebChromeClient() {

    override fun onProgressChanged(view: WebView, newProgress: Int) {
        activity.onProgress(newProgress)
    }

    override fun onReceivedTitle(view: WebView, title: String?) {
        super.onReceivedTitle(view, title)
        activity.onTitleChanged(title)
    }

    // ----- full-screen video -----

    override fun onShowCustomView(view: View, callback: CustomViewCallback) {
        activity.showCustomView(view, callback)
    }

    @Deprecated("Deprecated in Java")
    override fun onShowCustomView(view: View, requestedOrientation: Int, callback: CustomViewCallback) {
        activity.showCustomView(view, callback)
    }

    override fun onHideCustomView() {
        activity.hideCustomView()
    }

    // ----- file chooser -----

    override fun onShowFileChooser(
        webView: WebView,
        filePathCallback: ValueCallback<Array<Uri>>,
        fileChooserParams: FileChooserParams,
    ): Boolean = activity.showFileChooser(filePathCallback, fileChooserParams)

    // ----- permissions: never grant silently; only the ones that make sense for a site shell -----

    override fun onGeolocationPermissionsShowPrompt(origin: String, callback: GeolocationPermissions.Callback) {
        // Location is not needed to browse; decline quietly.
        callback.invoke(origin, false, false)
    }

    override fun onPermissionRequest(request: PermissionRequest) {
        // Camera / microphone requests are declined by default. Extend here if the site needs them.
        request.deny()
    }

    override fun onJsAlert(view: WebView, url: String, message: String, result: android.webkit.JsResult): Boolean {
        // Use native-styled dialogs instead of the WebView's default ones.
        activity.showJsDialog(message, url, positiveOnly = true) { result.confirm() }
        return true
    }

    override fun onJsConfirm(view: WebView, url: String, message: String, result: android.webkit.JsResult): Boolean {
        activity.showJsDialog(message, url, positiveOnly = false) { ok ->
            if (ok) result.confirm() else result.cancel()
        }
        return true
    }

    override fun onCreateWindow(view: WebView, isDialog: Boolean, isUserGesture: Boolean, resultMsg: Message): Boolean {
        // target=_blank links: load in the same WebView instead of opening a popup window.
        val transport = resultMsg.obj as? android.webkit.WebView.WebViewTransport
        val probe = WebView(view.context)
        probe.webViewClient = object : android.webkit.WebViewClient() {
            override fun shouldOverrideUrlLoading(v: WebView, request: android.webkit.WebResourceRequest): Boolean {
                val url = request.url
                v.stopLoading()
                v.destroy()
                if (url != null) activity.loadInShell(url)
                return true
            }
        }
        transport?.webView = probe
        resultMsg.sendToTarget()
        return true
    }

    override fun onConsoleMessage(consoleMessage: ConsoleMessage): Boolean {
        if (BuildConfig.DEBUG) {
            android.util.Log.d("GlassWeb", "${consoleMessage.messageLevel()} ${consoleMessage.message()} @${consoleMessage.lineNumber()} ${consoleMessage.sourceId()}")
        }
        return true
    }
}
