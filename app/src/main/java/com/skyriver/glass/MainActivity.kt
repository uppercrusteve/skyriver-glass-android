package com.skyriver.glass

import android.Manifest
import android.app.DownloadManager
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.SystemClock
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.DownloadListener
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.addCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.browser.customtabs.CustomTabsIntent
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.core.view.doOnAttach
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout
import com.google.android.material.dialog.MaterialAlertDialogBuilder

class MainActivity : AppCompatActivity() {

    lateinit var config: GlassConfig
        private set

    private lateinit var webView: WebView
    private lateinit var swipe: SwipeRefreshLayout
    private lateinit var injector: OverlayInjector
    private lateinit var root: FrameLayout

    private val fullscreenContainer: FrameLayout by lazy {
        FrameLayout(this).apply {
            setBackgroundColor(Color.BLACK)
            visibility = View.GONE
            keepScreenOn = true
        }
    }
    private var customView: View? = null
    private var customViewCallback: WebChromeClient.CustomViewCallback? = null
    private var pendingFileCallback: ValueCallback<Array<Uri>>? = null
    private var lastBackPress = 0L
    private lateinit var siteAuth: SiteAuthManager
    private var darkUi = false
    private var insetLeft = 0
    private var insetTop = 0
    private var insetRight = 0
    private var insetBottom = 0

    private val fileChooserLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            pendingFileCallback?.onReceiveValue(
                WebChromeClient.FileChooserParams.parseResult(result.resultCode, result.data)
            )
            pendingFileCallback = null
        }

    private val storagePermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            toast(if (granted) "权限已授予，请重新点击下载" else "缺少存储权限，无法下载")
        }

    // ------------------------------------------------------------------ lifecycle

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        config = (application as GlassApp).config
        siteAuth = SiteAuthManager(this)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        buildUi()
        setUpInsets()
        setUpWebView()
        setUpBackHandling()
        injector = OverlayInjector(this, webView, config)
        webView.webViewClient = GlassWebViewClient(this, config, injector)
        webView.webChromeClient = GlassWebChrome(this)
        webView.addJavascriptInterface(
            GlassBridge(this, webView, config, bridgeCallbacks),
            GlassBridge.NAME,
        )
        addContentView(
            fullscreenContainer,
            ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT),
        )
        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState)
        } else {
            handleIntent(intent)
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleIntent(intent)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onPause() {
        super.onPause()
        if (::webView.isInitialized) webView.onPause()
    }

    override fun onResume() {
        super.onResume()
        if (::webView.isInitialized) webView.onResume()
    }

    override fun onDestroy() {
        if (::webView.isInitialized) {
            webView.stopLoading()
            webView.destroy()
        }
        runCatching { siteAuth.shutdown() }
        super.onDestroy()
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        applySystemBarAppearance()
        pushInsetsToOverlay()
    }

    // ------------------------------------------------------------------ UI construction

    private fun buildUi() {
        root = FrameLayout(this).apply { id = View.generateViewId() }
        swipe = SwipeRefreshLayout(this).apply {
            isEnabled = config.pullToRefresh
            setColorSchemeResources(R.color.refresh_accent)
            setProgressBackgroundColorSchemeResource(R.color.refresh_background)
        }
        webView = WebView(this)
        swipe.addView(webView, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        root.addView(swipe, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        setContentView(root)
    }

    private fun setUpInsets() {
        WindowCompat.setDecorFitsSystemWindows(window, false)
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            val cutout = insets.getInsets(WindowInsetsCompat.Type.displayCutout())
            insetLeft = maxOf(bars.left, cutout.left)
            insetTop = maxOf(bars.top, cutout.top)
            insetRight = maxOf(bars.right, cutout.right)
            insetBottom = maxOf(bars.bottom, ime.bottom)
            if (config.localApp) {
                // True edge-to-edge: let the WebView glass wallpaper, nav blur, and bottom dock extend
                // behind system bars, while CSS consumes exact native insets via --safe-top / --safe-bottom.
                v.setPadding(0, 0, 0, 0)
            } else {
                v.setPadding(insetLeft, insetTop, insetRight, insetBottom)
            }
            pushInsetsToOverlay(insetBottom, insetTop)
            insets
        }
        applySystemBarAppearance()
        root.doOnAttach { ViewCompat.requestApplyInsets(root) }
    }

    private fun nudgeFirstFrame(delay: Long) {
        webView.postDelayed({
            if (isFinishing || isDestroyed) return@postDelayed
            val t = SystemClock.uptimeMillis()
            val down = MotionEvent.obtain(t, t, MotionEvent.ACTION_DOWN, 2f, 2f, 0)
            webView.dispatchTouchEvent(down)
            down.recycle()
            webView.postDelayed({
                if (isFinishing || isDestroyed) return@postDelayed
                val up = MotionEvent.obtain(t, SystemClock.uptimeMillis(), MotionEvent.ACTION_UP, 2f, 2f, 0)
                webView.dispatchTouchEvent(up)
                up.recycle()
                webView.invalidate()
            }, 40)
        }, delay)
    }

    private fun isDarkMode(): Boolean =
        if (config.localApp) darkUi
        else (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES

    private fun applySystemBarAppearance() {
        root.setBackgroundColor(ContextCompat.getColor(this, if (isDarkMode()) R.color.chrome_dark else R.color.chrome_light))
        WindowInsetsControllerCompat(window, root).apply {
            isAppearanceLightStatusBars = !isDarkMode()
            isAppearanceLightNavigationBars = !isDarkMode()
        }
    }

    private fun pushInsetsToOverlay(bottom: Int = insetBottom, top: Int = insetTop) {
        if (!::injector.isInitialized) return
        // Let the overlay or local app consume exact native system bar / IME insets.
        injector.exec(
            "window.__glass.setInsets({top:$top,right:$insetRight,bottom:$bottom,left:$insetLeft});" +
                "window.__glass.setTheme({auto:true});",
        )
    }

    // ------------------------------------------------------------------ WebView setup

    private fun setUpWebView() {
        with(webView.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = config.localApp
            allowContentAccess = true
            if (config.localApp) {
                // The bundled HTML app calls skyriver APIs from a file:// origin.
                @Suppress("DEPRECATION")
                allowUniversalAccessFromFileURLs = true
            }
            cacheMode = WebSettings.LOAD_DEFAULT
            setSupportZoom(true)
            builtInZoomControls = true
            displayZoomControls = false
            mediaPlaybackRequiresUserGesture = true
            setSupportMultipleWindows(true)
            javaScriptCanOpenWindowsAutomatically = true
            useWideViewPort = true
            loadWithOverviewMode = true
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            if (config.desktopMode) {
                useWideViewPort = true
                userAgentString = DESKTOP_UA + config.userAgentAppend
            } else {
                userAgentString = mobileUserAgent(userAgentString, config)
            }
        }
        webView.setBackgroundColor(Color.parseColor("#EEF3FA"))
        webView.isVerticalScrollBarEnabled = false
        webView.isHorizontalScrollBarEnabled = false
        webView.setLayerType(if (GlassApp.isEmulator()) View.LAYER_TYPE_SOFTWARE else View.LAYER_TYPE_NONE, null)
        CookieManager.getInstance().apply {
            setAcceptCookie(true)
            setAcceptThirdPartyCookies(webView, true)
        }
        webView.setDownloadListener(DownloadListener { url, ua, disposition, mimetype, _ ->
            startDownload(url, ua, disposition, mimetype)
        })
        swipe.setOnRefreshListener { webView.reload() }
    }

    private fun mobileUserAgent(default: String, config: GlassConfig): String {
        var ua = default
        if (config.stripWebViewMarker) {
            // Present as regular Chrome Mobile so Cloudflare's challenge can run normally in the WebView.
            ua = ua.replace("; wv)", ")").replace(" Version/4.0", "")
        }
        val suffix = config.userAgentAppend.trim()
        return if (suffix.isEmpty() || ua.contains(suffix)) ua else "$ua $suffix"
    }

    // ------------------------------------------------------------------ navigation

    /** @return true when the shell handled the URL itself (do not load it in the WebView). */
    fun handleNavigation(url: Uri, config: GlassConfig): Boolean {
        when (url.scheme?.lowercase()) {
            "http", "https" -> {
                if (config.isAllowedHost(url.host)) return false
                if (config.externalLinks == "webview") return false
                openExternal(url)
                return true
            }
            "about", "javascript", "data", "blob" -> return false
            "file" -> return false // bundled app pages
            "mailto", "tel", "sms", "geo", "market" -> {
                try {
                    startActivity(Intent(Intent.ACTION_VIEW, url))
                } catch (_: Exception) {
                    toast("没有应用可以打开此链接")
                }
                return true
            }
            else -> // intent:// and unknown schemes are blocked on purpose
                return true
        }
    }

    /** Load a URL in the main WebView when it belongs to the wrapped site, otherwise apply the external policy. */
    fun loadInShell(url: Uri) {
        if (url.scheme?.lowercase() in listOf("http", "https") && config.isAllowedHost(url.host)) {
            webView.loadUrl(url.toString())
        } else {
            handleNavigation(url, config)
        }
    }

    private fun openExternal(url: Uri) {
        if (config.externalLinks == "customtab") {
            try {
                CustomTabsIntent.Builder()
                    .setToolbarColor(ContextCompat.getColor(this, if (isDarkMode()) R.color.chrome_dark else R.color.chrome_light))
                    .setShowTitle(true)
                    .setShareState(CustomTabsIntent.SHARE_STATE_ON)
                    .build()
                    .launchUrl(this, url)
                return
            } catch (_: Exception) {
                // fall through to the default browser
            }
        }
        try {
            startActivity(Intent(Intent.ACTION_VIEW, url))
        } catch (_: Exception) {
            toast("没有找到浏览器")
        }
    }

    private fun handleIntent(intent: Intent?) {
        if (intent?.action == Intent.ACTION_VIEW) {
            val url = intent.data ?: return
            if (url.scheme in listOf("http", "https") && config.isAllowedHost(url.host)) {
                webView.loadUrl(url.toString())
                return
            }
        }
        if (webView.url == null) webView.loadUrl(config.effectiveStartUrl)
    }

    // ------------------------------------------------------------------ page events (from clients)

    fun onPageStarted(url: String?) {
        if (!::injector.isInitialized) return
        injector.exec("window.__glass.onPageStarted();")
    }

    fun onPageFinished(url: String?) {
        swipe.isRefreshing = false
        // Some devices don't submit the first composited frame until a touch.
        // A harmless tap in the top-left margin settles that without changing state.
        nudgeFirstFrame(200)
        nudgeFirstFrame(900)
        if (!::injector.isInitialized) return
        pushInsetsToOverlay()
        injector.exec("window.__glass.setPageUrl(${org.json.JSONObject.quote(url ?: "")});")
    }

    fun onProgress(progress: Int) {
        if (!::injector.isInitialized) return
        injector.exec("window.__glass.setProgress($progress);")
        if (progress >= 100) swipe.isRefreshing = false
    }

    fun onTitleChanged(title: String?) {
        // The shell keeps its own app name; page titles are only used for sharing.
    }

    // ------------------------------------------------------------------ full-screen video

    fun showCustomView(view: View, callback: WebChromeClient.CustomViewCallback) {
        if (customView != null) {
            callback.onCustomViewHidden()
            return
        }
        customView = view
        customViewCallback = callback
        fullscreenContainer.removeAllViews()
        fullscreenContainer.addView(view, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        fullscreenContainer.visibility = View.VISIBLE
        WindowInsetsControllerCompat(window, root).apply {
            hide(WindowInsetsCompat.Type.systemBars())
            systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        }
    }

    fun hideCustomView() {
        customView?.let { fullscreenContainer.removeView(it) }
        customView = null
        customViewCallback?.onCustomViewHidden()
        customViewCallback = null
        fullscreenContainer.visibility = View.GONE
        WindowInsetsControllerCompat(window, root).show(WindowInsetsCompat.Type.systemBars())
    }

    // ------------------------------------------------------------------ file chooser / dialogs / downloads

    fun showFileChooser(
        callback: ValueCallback<Array<Uri>>,
        params: WebChromeClient.FileChooserParams,
    ): Boolean {
        pendingFileCallback?.onReceiveValue(null)
        pendingFileCallback = callback
        val intent = params.createIntent().apply {
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION)
            if (params.mode == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE) {
                putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
            }
        }
        return try {
            fileChooserLauncher.launch(intent)
            true
        } catch (_: Exception) {
            pendingFileCallback = null
            false
        }
    }

    fun showJsDialog(message: String, url: String, positiveOnly: Boolean, onResult: (Boolean) -> Unit) {
        if (isFinishing || isDestroyed) {
            onResult(false)
            return
        }
        val builder = MaterialAlertDialogBuilder(this)
            .setTitle(getString(R.string.app_name))
            .setMessage(message)
            .setCancelable(false)
        if (positiveOnly) {
            builder.setPositiveButton("确定") { _, _ -> onResult(true) }
        } else {
            builder.setPositiveButton("确定") { _, _ -> onResult(true) }
                .setNegativeButton("取消") { _, _ -> onResult(false) }
        }
        builder.show()
    }

    private fun startDownload(url: String, userAgent: String?, disposition: String?, mimeType: String?) {
        if (url.startsWith("data:") || url.startsWith("blob:") || !URLUtil.isValidUrl(url)) {
            toast("该链接不支持直接下载")
            return
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED
        ) {
            storagePermissionLauncher.launch(Manifest.permission.WRITE_EXTERNAL_STORAGE)
            return
        }
        val fileName = guessFileName(url, disposition)
        val request = DownloadManager.Request(Uri.parse(url)).apply {
            setMimeType(mimeType ?: guessMime(fileName))
            addRequestHeader("Cookie", CookieManager.getInstance().getCookie(url) ?: "")
            addRequestHeader("User-Agent", userAgent ?: webView.settings.userAgentString)
            setTitle(fileName)
            setDescription(getString(R.string.app_name))
            setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
            setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName)
        }
        try {
            getSystemService(DownloadManager::class.java).enqueue(request)
            toast("开始下载：$fileName")
        } catch (_: Exception) {
            toast("下载失败")
        }
    }

    private fun guessFileName(url: String, disposition: String?): String {
        disposition?.let {
            Regex("filename\\*?=(?:UTF-8'')?\"?([^\";]+)\"?", RegexOption.IGNORE_CASE).find(it)?.groupValues?.get(1)?.let { name ->
                return sanitize(java.net.URLDecoder.decode(name, "UTF-8"))
            }
        }
        val tail = runCatching { Uri.parse(url).lastPathSegment }.getOrNull()
        return sanitize((tail?.takeIf { it.isNotBlank() } ?: "download").substringBefore('?'))
    }

    private fun guessMime(name: String): String =
        android.webkit.MimeTypeMap.getSingleton().getMimeTypeFromExtension(name.substringAfterLast('.', "").lowercase())
            ?: "application/octet-stream"

    private fun sanitize(name: String) = name.replace(Regex("[\\\\/:*?\"<>|\\x00-\\x1f]"), "_").take(120)

    fun toast(msg: String) {
        if (isFinishing || isDestroyed) return
        Toast.makeText(this, msg, Toast.LENGTH_SHORT).show()
    }

    // ------------------------------------------------------------------ back handling

    private fun setUpBackHandling() {
        onBackPressedDispatcher.addCallback(this) {
            when {
                customView != null -> hideCustomView()
                webView.canGoBack() -> webView.goBack()
                else -> {
                    val now = android.os.SystemClock.uptimeMillis()
                    if (now - lastBackPress < 2000) finish() else {
                        lastBackPress = now
                        toast("再按一次退出")
                    }
                }
            }
        }
    }

    private val bridgeCallbacks = object : GlassBridge.Callbacks {
        override fun onShare() {
            val title = webView.title ?: getString(R.string.app_name)
            val url = webView.url ?: config.startUrl
            val send = Intent(Intent.ACTION_SEND).apply {
                type = "text/plain"
                putExtra(Intent.EXTRA_SUBJECT, title)
                putExtra(Intent.EXTRA_TEXT, "$title\n$url")
            }
            try {
                startActivity(Intent.createChooser(send, "分享"))
            } catch (_: Exception) {
                toast("没有可用的分享应用")
            }
        }

        override fun onOpenExternal(url: Uri) = openExternal(url)

        override fun onHome() {
            webView.loadUrl(config.effectiveStartUrl)
        }

        override fun onToast(message: String) = toast(message)

        override fun onOpenService(route: String, title: String) {
            startActivity(Intent(this@MainActivity, ServiceActivity::class.java).apply {
                putExtra(ServiceActivity.EXTRA_ROUTE, route)
                putExtra(ServiceActivity.EXTRA_TITLE, title)
                putExtra(ServiceActivity.EXTRA_DARK, isDarkMode())
            })
        }

        override fun onLoginSite(user: String, pass: String) {
            if (user.isBlank() || pass.isBlank()) {
                emitSiteAuth("""{"ok":false,"state":"need_login","msg":"请先填写站点账号和密码"}""")
                return
            }
            siteAuth.loginAsync(user, pass) { result ->
                emitSiteAuth(buildAuthJson(result.ok, result.message, result.needManual))
            }
        }

        override fun onCheckSite() {
            siteAuth.statusAsync { result ->
                emitSiteAuth(buildAuthJson(result.ok, result.message, result.needManual))
            }
        }

        override fun onSetSiteAccount(user: String, pass: String, auto: Boolean) {
            siteAuth.setAccount(user, pass, auto)
        }

        override fun onBarTheme(dark: Boolean) {
            if (darkUi == dark) return
            darkUi = dark
            applySystemBarAppearance()
        }
    }

    private fun buildAuthJson(ok: Boolean, message: String, needManual: Boolean): String =
        org.json.JSONObject()
            .put("ok", ok)
            .put("state", if (ok) "ok" else if (needManual) "need_manual" else "need_login")
            .put("msg", message)
            .toString()

    private fun emitSiteAuth(json: String) {
        if (!::webView.isInitialized) return
        webView.post {
            webView.evaluateJavascript(
                "window.__onSiteAuth && window.__onSiteAuth(${org.json.JSONObject.quote(json)});",
                null,
            )
        }
    }

    companion object {
        private const val DESKTOP_UA =
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36"
    }
}
