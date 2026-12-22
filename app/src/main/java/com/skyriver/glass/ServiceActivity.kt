package com.skyriver.glass

import android.Manifest
import android.app.DownloadManager
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.Typeface
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.DownloadListener
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.ImageButton
import android.widget.LinearLayout
import android.widget.PopupMenu
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.activity.addCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout

/**
 * In-app browser for the 乐跑 / 学习强国 workbench.
 *
 * It keeps the site chrome out of the way, auto-signs in with the saved site
 * account, and hands the page a mobile viewport.
 */
class ServiceActivity : AppCompatActivity() {

    private lateinit var root: LinearLayout
    private lateinit var webView: WebView
    private lateinit var swipe: SwipeRefreshLayout
    private lateinit var progress: ProgressBar
    private lateinit var titleView: TextView
    private lateinit var subTitleView: TextView
    private lateinit var overlay: FrameLayout

    private lateinit var siteAuth: SiteAuthManager
    private var route = "index"
    private var displayTitle = "天河服务"
    private var darkUi = false
    private var targetPending = false
    private var autoTrying = false
    private var autoFailed = false
    private var loadErrored = false
    private var desktop = false
    private var pendingFileCallback: ValueCallback<Array<Uri>>? = null

    private val fileChooser =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            pendingFileCallback?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result.resultCode, result.data))
            pendingFileCallback = null
        }

    private val storagePermission =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            toast(if (granted) "权限已授予，请重新点击下载" else "缺少存储权限")
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        route = sanitizeRoute(intent.getStringExtra(EXTRA_ROUTE))
        displayTitle = intent.getStringExtra(EXTRA_TITLE)?.take(40) ?: "天河服务"
        val sysNight = (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
        darkUi = intent.getBooleanExtra(EXTRA_DARK, sysNight)
        siteAuth = SiteAuthManager(this)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        buildUi()
        applyInsets()
        setupWebView()
        onBackPressedDispatcher.addCallback(this) { onBackPressedCompat() }
        enter()
    }

    override fun onDestroy() {
        runCatching { siteAuth.shutdown() }
        runCatching { webView.stopLoading(); webView.destroy() }
        super.onDestroy()
    }

    override fun onPause() {
        super.onPause()
        webView.onPause()
    }

    override fun onResume() {
        super.onResume()
        webView.onResume()
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        applyBars()
    }

    // ------------------------------------------------------------------ layout

    private fun buildUi() {
        val pageBg = Color.parseColor(if (darkUi) "#0B101C" else "#EEF3FA")
        val barBg = Color.parseColor(if (darkUi) "#111827" else "#F7FAFF")
        val titleColor = Color.parseColor(if (darkUi) "#F8FAFC" else "#0B1324")
        val subColor = Color.parseColor(if (darkUi) "#94A3B8" else "#64748B")
        val iconTint = Color.parseColor(if (darkUi) "#E2E8F0" else "#1E293B")
        val dividerColor = Color.parseColor(if (darkUi) "#1F2937" else "#E2E8F0")

        root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(barBg)
        }
        val toolbar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(4), 0, dp(4), 0)
            setBackgroundColor(barBg)
        }
        val back = iconButton(R.drawable.ic_back, "返回", iconTint) { onBackPressedCompat() }
        val titleBox = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(4), 0, dp(4), 0)
        }
        titleView = TextView(this).apply {
            text = displayTitle
            setTextColor(titleColor)
            textSize = 15f
            typeface = Typeface.DEFAULT_BOLD
            maxLines = 1
            ellipsize = android.text.TextUtils.TruncateAt.END
        }
        subTitleView = TextView(this).apply {
            text = "skyriver.icu · 安全会话"
            setTextColor(subColor)
            textSize = 10.5f
            maxLines = 1
            ellipsize = android.text.TextUtils.TruncateAt.END
        }
        titleBox.addView(titleView)
        titleBox.addView(subTitleView)

        val refreshBtn = TextView(this).apply {
            text = "↻"
            textSize = 18f
            gravity = Gravity.CENTER
            setTextColor(iconTint)
            contentDescription = "刷新"
            setOnClickListener { webView.reload() }
        }
        val more = iconButton(R.drawable.ic_more, "更多", iconTint) { showMenu(it) }
        toolbar.addView(back, LinearLayout.LayoutParams(dp(40), dp(40)))
        toolbar.addView(titleBox, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f))
        toolbar.addView(refreshBtn, LinearLayout.LayoutParams(dp(38), dp(40)))
        toolbar.addView(more, LinearLayout.LayoutParams(dp(40), dp(40)))

        val hairline = View(this).apply {
            setBackgroundColor(dividerColor)
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 1)
        }

        progress = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
            max = 100
            progressDrawable = ContextCompat.getDrawable(this@ServiceActivity, R.drawable.progress_service)
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(2))
            visibility = View.GONE
        }

        swipe = SwipeRefreshLayout(this).apply {
            setColorSchemeResources(R.color.refresh_accent)
            setProgressBackgroundColorSchemeResource(R.color.refresh_background)
            setOnRefreshListener { webView.reload() }
        }
        webView = WebView(this)
        swipe.addView(webView, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))

        val contentFrame = FrameLayout(this).apply { setBackgroundColor(pageBg) }
        contentFrame.addView(swipe, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        overlay = FrameLayout(this)
        overlay.addView(buildStatusView(), FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        overlay.visibility = View.VISIBLE
        contentFrame.addView(overlay, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))

        root.addView(toolbar, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(44)))
        root.addView(hairline)
        root.addView(progress)
        root.addView(contentFrame, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
        setContentView(root)
    }

    private fun buildStatusView(): View {
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setBackgroundColor(Color.parseColor(if (darkUi) "#0B101C" else "#F5F8FD"))
            setPadding(dp(30), dp(30), dp(30), dp(30))
        }
        box.addView(ProgressBar(this).apply {
            indeterminateTintList = ContextCompat.getColorStateList(this@ServiceActivity, R.color.refresh_accent)
        }, LinearLayout.LayoutParams(dp(32), dp(32)))
        val label = TextView(this).apply {
            id = R.id.status_label
            text = "正在连接天河服务…"
            setTextColor(Color.parseColor(if (darkUi) "#94A3B8" else "#52617A"))
            textSize = 13f
            gravity = Gravity.CENTER
            setPadding(0, dp(12), 0, 0)
        }
        box.addView(label)
        val retry = TextView(this).apply {
            id = R.id.status_retry
            text = "手动登录"
            setTextColor(Color.parseColor("#0A84FF"))
            textSize = 13.5f
            typeface = Typeface.DEFAULT_BOLD
            setPadding(dp(12), dp(8), dp(12), dp(8))
            setOnClickListener {
                autoFailed = false
                loadLogin("自动登录未完成，可手动登录")
            }
            visibility = View.GONE
        }
        box.addView(retry)
        box.tag = retry
        return box
    }

    private fun applyInsets() {
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            val cutout = insets.getInsets(WindowInsetsCompat.Type.displayCutout())
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            v.setPadding(
                maxOf(bars.left, cutout.left),
                maxOf(bars.top, cutout.top),
                maxOf(bars.right, cutout.right),
                maxOf(bars.bottom, ime.bottom),
            )
            insets
        }
        applyBars()
        ViewCompat.requestApplyInsets(root)
    }

    private fun applyBars() {
        WindowInsetsControllerCompat(window, root).apply {
            isAppearanceLightStatusBars = !darkUi
            isAppearanceLightNavigationBars = !darkUi
        }
    }

    // ------------------------------------------------------------------ web setup

    private fun setupWebView() {
        with(webView.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowContentAccess = true
            cacheMode = WebSettings.LOAD_DEFAULT
            useWideViewPort = true
            loadWithOverviewMode = true
            builtInZoomControls = true
            displayZoomControls = false
            setSupportZoom(false)
            mediaPlaybackRequiresUserGesture = true
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            userAgentString = MOBILE_UA
        }
        webView.setBackgroundColor(Color.parseColor(if (darkUi) "#0B101C" else "#EEF3FA"))
        webView.isVerticalScrollBarEnabled = false
        webView.isHorizontalScrollBarEnabled = false
        webView.setLayerType(if (GlassApp.isEmulator()) View.LAYER_TYPE_SOFTWARE else View.LAYER_TYPE_NONE, null)
        CookieManager.getInstance().apply {
            setAcceptCookie(true)
            setAcceptThirdPartyCookies(webView, true)
        }
        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val url = request.url
                if (url.scheme == "http" || url.scheme == "https") return false
                return try {
                    startActivity(Intent(Intent.ACTION_VIEW, url)); true
                } catch (_: ActivityNotFoundException) {
                    toast("没有应用可以打开该链接"); true
                }
            }

            override fun onPageStarted(view: WebView?, url: String?, favicon: android.graphics.Bitmap?) {
                super.onPageStarted(view, url, favicon)
                if (isLoginUrl(url)) {
                    titleView.text = "登录站点"
                    subTitleView.text = "skyriver.icu · 请验证登录"
                    if (autoTrying || autoFailed) return
                    if (siteAuth.autoEnabled() && siteAuth.hasAccount()) tryAutoLogin()
                }
            }

            override fun onPageCommitVisible(view: WebView?, url: String?) {
                super.onPageCommitVisible(view, url)
                if (!isLoginUrl(url)) {
                    if (!loadErrored) overlay.visibility = View.GONE
                    titleView.text = displayTitle
                    subTitleView.text = "skyriver.icu · ${if (desktop) "电脑版视图" else "已适配手机阅读"}"
                    injectReaderCss(force = false)
                }
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                progress.visibility = View.GONE
                swipe.isRefreshing = false
                if (!loadErrored) overlay.visibility = View.GONE
                android.util.Log.d("SitePage", "finished url=$url login=${isLoginUrl(url)} targetPending=$targetPending")
                if (isLoginUrl(url)) {
                    swipe.isEnabled = false
                    return
                }
                swipe.isEnabled = true
                titleView.text = displayTitle
                subTitleView.text = "skyriver.icu · ${if (desktop) "电脑版视图" else "已适配手机阅读"}"
                injectReaderCss(force = true)
                if (targetPending && !isLoginUrl(url) && url?.contains("skyriver.icu") == true) {
                    view?.evaluateJavascript("document.body.innerText.indexOf('退出登录')>=0") { result ->
                        if (result == "true") {
                            targetPending = false
                            autoTrying = false
                            loadTarget()
                        }
                    }
                }
            }

            override fun onReceivedError(view: WebView?, request: WebResourceRequest?, error: WebResourceError?) {
                super.onReceivedError(view, request, error)
                if (request?.isForMainFrame == true) {
                    loadErrored = true
                    showError(error?.description?.toString() ?: "页面加载失败")
                }
            }
        }
        webView.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                progress.progress = newProgress
                progress.visibility = if (newProgress in 1..99) View.VISIBLE else View.GONE
                val currentUrl = view?.url
                if (newProgress >= 35 && !currentUrl.isNullOrBlank() && currentUrl.startsWith("http") && !isLoginUrl(currentUrl)) {
                    injectReaderCss(force = false)
                }
            }

            override fun onReceivedTitle(view: WebView?, title: String?) {
                val t = title?.trim().orEmpty()
                if (t.isNotBlank() && !t.contains("天河") && !isLoginUrl(view?.url)) titleView.text = t.take(24)
            }

            override fun onShowFileChooser(
                view: WebView?,
                callback: ValueCallback<Array<Uri>>?,
                params: FileChooserParams?,
            ): Boolean {
                pendingFileCallback?.onReceiveValue(null)
                pendingFileCallback = callback
                val intent = params?.createIntent()?.apply {
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                } ?: Intent(Intent.ACTION_GET_CONTENT).apply { type = "*/*" }
                return try { fileChooser.launch(intent); true } catch (_: Exception) {
                    pendingFileCallback = null; false
                }
            }
        }
        webView.setDownloadListener(DownloadListener { url, ua, disposition, mime, _ ->
            download(url, ua, disposition, mime)
        })
        swipe.setColorSchemeResources(R.color.refresh_accent)
    }

    // ------------------------------------------------------------------ auth flow

    private fun enter() {
        targetPending = true
        siteAuth.statusAsync { status ->
            if (isFinishing) return@statusAsync
            if (status.ok) {
                autoTrying = false
                loadTarget()
            } else if (siteAuth.autoEnabled() && siteAuth.hasAccount()) {
                tryAutoLogin()
            } else {
                loadLogin("请登录天河站点")
            }
        }
    }

    private fun tryAutoLogin() {
        if (autoTrying || autoFailed) return
        autoTrying = true
        overlay.visibility = View.VISIBLE
        (overlay.getChildAt(0) as? View)?.findViewById<TextView>(R.id.status_label)?.text = "正在识别验证码并登录…"
        (overlay.getChildAt(0) as? View)?.findViewById<TextView>(R.id.status_retry)?.visibility = View.GONE
        siteAuth.loginAsync(siteAuth.user(), siteAuth.storedPassword()) { result ->
            if (isFinishing) return@loginAsync
            autoTrying = false
            if (result.ok) {
                autoFailed = false
                loadTarget()
            } else {
                autoFailed = true
                loadLogin(result.message)
            }
        }
    }

    private fun loadTarget() {
        android.util.Log.d("SitePage", "loadTarget $route")
        targetPending = false
        loadErrored = false
        overlay.visibility = View.GONE
        titleView.text = displayTitle
        webView.loadUrl("$SITE/index/$route")
    }

    private fun loadLogin(message: String) {
        targetPending = true
        loadErrored = false
        overlay.visibility = View.GONE
        titleView.text = "登录站点"
        webView.loadUrl("$SITE/index/login")
        toast(message)
    }

    // ------------------------------------------------------------------ reader css

    private fun injectReaderCss(force: Boolean = true) {
        val forceJs = if (force) "true" else "false"
        val js = """
          (function(){
            var root=document.head||document.documentElement;
            if(!root) return;
            var old=document.getElementById('__th_reader');
            if(old && !$forceJs) return;
            var vp=document.querySelector('meta[name=viewport]');
            if(!vp){vp=document.createElement('meta');vp.name='viewport';root.appendChild(vp);}
            vp.content='width=device-width, initial-scale=1, maximum-scale=3, viewport-fit=cover';
            if(old) old.remove();
            var st=document.createElement('style'); st.id='__th_reader';
            st.textContent=${JSONObjectQuote(READER_CSS)};
            root.appendChild(st);
            if($forceJs){
              setTimeout(function(){
                try{
                  var bad=[];document.querySelectorAll('body *').forEach(function(el){
                    var r=el.getBoundingClientRect();
                    if(r.width>window.innerWidth+2&&r.height>4&&bad.length<18){bad.push((el.tagName+'.'+String(el.className)).slice(0,90)+'@'+Math.round(r.width)+'/'+Math.round(r.x));}
                  });
                  console.log('TH_OVERFLOW',window.innerWidth,document.documentElement.scrollWidth,JSON.stringify(bad));
                  var names=['#content','.app-content-body','.wrapper-md','#app','.el-card'];var rects={};
                  names.forEach(function(n){var e=document.querySelector(n);if(e){var r=e.getBoundingClientRect();var c=getComputedStyle(e);rects[n]=[Math.round(r.x),Math.round(r.width),c.paddingLeft,c.paddingRight,c.marginLeft,c.marginRight,c.width];}});
                  console.log('TH_LAYOUT',JSON.stringify(rects));
                }catch(e){}
              },600);
            }
          })();
        """.trimIndent()
        webView.evaluateJavascript(js, null)
    }

    private fun JSONObjectQuote(s: String): String = org.json.JSONObject.quote(s)

    // ------------------------------------------------------------------ menu / toolbar

    private fun showMenu(anchor: View) {
        PopupMenu(this, anchor).apply {
            menu.add("刷新页面")
            menu.add(if (desktop) "切换手机版" else "切换电脑版")
            menu.add("在浏览器打开")
            menu.add("站点首页")
            setOnMenuItemClickListener { item ->
                when (item.title.toString()) {
                    "刷新页面" -> webView.reload()
                    "切换电脑版" -> setDesktop(true)
                    "切换手机版" -> setDesktop(false)
                    "在浏览器打开" -> runCatching {
                        startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(webView.url ?: SITE)))
                    }
                    "站点首页" -> {
                        route = "index"; displayTitle = "天河站点"; loadTarget()
                    }
                }
                true
            }
            show()
        }
    }

    private fun setDesktop(enabled: Boolean) {
        desktop = enabled
        webView.settings.userAgentString = if (enabled) DESKTOP_UA else MOBILE_UA
        webView.settings.useWideViewPort = true
        webView.settings.loadWithOverviewMode = true
        webView.reload()
    }

    // ------------------------------------------------------------------ misc

    private fun showError(message: String) {
        overlay.visibility = View.VISIBLE
        val box = overlay.getChildAt(0) as? LinearLayout ?: return
        (box.getChildAt(1) as? TextView)?.text = "页面加载失败：$message"
        val retry = box.tag as? TextView
        retry?.text = "重新加载"
        retry?.visibility = View.VISIBLE
        retry?.setOnClickListener { overlay.visibility = View.GONE; loadErrored = false; webView.reload() }
    }

    private fun isLoginUrl(url: String?): Boolean = url?.contains("/index/login") == true

    private fun sanitizeRoute(raw: String?): String {
        val value = raw?.trim().orEmpty().take(80)
        if (!value.matches(Regex("[A-Za-z0-9_./-]+")) || value.contains("..")) return "index"
        return value.trimStart('/')
    }

    private fun onBackPressedCompat() {
        if (webView.canGoBack()) webView.goBack() else finish()
    }

    private fun download(url: String, ua: String?, disposition: String?, mime: String?) {
        if (!URLUtil.isValidUrl(url)) { toast("链接不可下载"); return }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED
        ) {
            storagePermission.launch(Manifest.permission.WRITE_EXTERNAL_STORAGE)
            return
        }
        val name = URLUtil.guessFileName(url, disposition, mime)
        val request = DownloadManager.Request(Uri.parse(url)).apply {
            setMimeType(mime ?: "application/octet-stream")
            addRequestHeader("Cookie", CookieManager.getInstance().getCookie(url) ?: "")
            addRequestHeader("User-Agent", ua ?: MOBILE_UA)
            setTitle(name)
            setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
            setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name)
        }
        runCatching {
            getSystemService(DownloadManager::class.java).enqueue(request)
            toast("开始下载：$name")
        }.onFailure { toast("下载失败") }
    }

    private fun iconButton(res: Int, label: String, tint: Int = Color.parseColor("#24334C"), onClick: (View) -> Unit): ImageButton =
        ImageButton(this).apply {
            setImageResource(res)
            background = null
            contentDescription = label
            setColorFilter(tint)
            setPadding(dp(9), dp(9), dp(9), dp(9))
            setOnClickListener(onClick)
        }

    private fun dp(v: Int): Int = (v * resources.displayMetrics.density).toInt()

    private fun toast(msg: String) {
        if (!isFinishing) Toast.makeText(this, msg, Toast.LENGTH_SHORT).show()
    }

    companion object {
        const val EXTRA_ROUTE = "route"
        const val EXTRA_TITLE = "title"
        const val EXTRA_DARK = "dark"
        private const val SITE = "https://skyriver.icu"
        private const val MOBILE_UA =
            "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36"
        private const val DESKTOP_UA =
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36"

        private const val READER_CSS = """
          *,*::before,*::after{box-sizing:border-box!important;}
          html,body{overscroll-behavior-y:contain;-webkit-text-size-adjust:100%;width:100%!important;max-width:100vw!important;overflow-x:hidden!important;}
          ::-webkit-scrollbar{width:0!important;height:0!important;}
          .row,.el-row{margin-left:0!important;margin-right:0!important;}
          [class*="col-"]{padding-left:8px!important;padding-right:8px!important;}
          .content,.block,.block-content,.container,.container-fluid{max-width:100%!important;}
          .lyear-layout-sidebar,.lyear-layout-header,.sidebar-footer,.lyear-toolbar,.navbar-fixed-top{display:none!important;}
          .lyear-layout-content{margin-left:0!important;width:100%!important;max-width:100%!important;padding-top:0!important;}
          #content{padding:10px 12px 26px!important;}
          .app-content-body,.wrapper-md{padding:0!important;}
          .panel,.card{border-radius:16px!important;box-shadow:none!important;border:0!important;}
          .container,.container-fluid{width:100%!important;max-width:100%!important;padding-left:12px!important;padding-right:12px!important;}
          body{background:#eef3fa!important;padding-bottom:calc(18px + env(safe-area-inset-bottom))!important;}
          img,iframe,video{max-width:100%!important;}
          .table-responsive{overflow-x:auto!important;-webkit-overflow-scrolling:touch;}
          .el-dialog{max-width:96vw!important;}
          .el-message-box{max-width:92vw!important;}
          .el-table{max-width:100%!important;overflow:hidden!important;}
          .el-table__header-wrapper,.el-table__body-wrapper{overflow-x:auto!important;-webkit-overflow-scrolling:touch;}
          .el-table__body-wrapper .el-scrollbar__wrap{overflow-x:auto!important;}
          .layui-layer{max-width:94vw!important;}
          input,select,textarea{font-size:16px!important;}
        """
    }
}
