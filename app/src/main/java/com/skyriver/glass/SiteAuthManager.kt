package com.skyriver.glass

import android.content.Context
import android.os.Handler
import android.os.Looper
import android.util.Base64
import android.webkit.CookieManager
import okhttp3.Cookie
import okhttp3.CookieJar
import okhttp3.FormBody
import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

/**
 * Signs in to the wrapped site on the user's behalf.
 *
 * The site captcha is answered by a vision model (Kimi). Credentials never leave
 * the device except as the normal login form post and the captcha image itself.
 */
class SiteAuthManager(private val context: Context) {

    data class AuthResult(val ok: Boolean, val message: String, val needManual: Boolean = false)

    private val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    private val worker = Executors.newSingleThreadExecutor()
    private val main = Handler(Looper.getMainLooper())
    private val cookieManager = CookieManager.getInstance()

    private val client = OkHttpClient.Builder()
        .cookieJar(BrowserCookieJar())
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(40, TimeUnit.SECONDS)
        .writeTimeout(40, TimeUnit.SECONDS)
        .followRedirects(true)
        .build()

    private val quickClient = client.newBuilder()
        .connectTimeout(6, TimeUnit.SECONDS)
        .readTimeout(7, TimeUnit.SECONDS)
        .build()

    fun setAccount(user: String, pass: String, auto: Boolean) {
        prefs.edit()
            .putString(KEY_USER, user.trim())
            .putString(KEY_PASS, pass)
            .putBoolean(KEY_AUTO, auto)
            .apply()
    }

    fun user(): String = prefs.getString(KEY_USER, "").orEmpty()

    fun hasAccount(): Boolean = user().isNotBlank() && pass().isNotBlank()

    fun autoEnabled(): Boolean = prefs.getBoolean(KEY_AUTO, true)

    fun storedPassword(): String = pass()

    private fun pass(): String = prefs.getString(KEY_PASS, "").orEmpty()

    fun statusAsync(callback: (AuthResult) -> Unit) {
        worker.execute {
            val logged = runCatching { verifyBlocking() }.getOrDefault(false)
            val msg = if (logged) "会话有效" else "登录已过期或尚未登录"
            main.post { callback(AuthResult(logged, msg, needManual = !logged)) }
        }
    }

    fun loginAsync(user: String, pass: String, callback: (AuthResult) -> Unit) {
        if (user.isBlank() || pass.isBlank()) {
            callback(AuthResult(false, "请先填写站点账号和密码", true))
            return
        }
        setAccount(user, pass, prefs.getBoolean(KEY_AUTO, true))
        worker.execute {
            val result = runCatching { loginBlocking(user.trim(), pass) }
                .getOrElse { AuthResult(false, "网络连接失败，可手动登录", true) }
            result.let { r ->
                if (r.ok) persistSessionCookies()
                main.post { callback(r) }
            }
        }
    }

    fun shutdown() {
        worker.shutdownNow()
    }

    // ------------------------------------------------------------------ flow

    private fun loginBlocking(user: String, pass: String): AuthResult {
        if (verifyBlocking()) return AuthResult(true, "会话已存在")
        if (BuildConfig.KIMI_API_KEY.isBlank()) return AuthResult(false, "未配置视觉模型密钥，请手动登录", true)

        var last = "自动登录失败"
        repeat(MAX_CAPTCHA_TRIES) { attempt ->
            val loginPage = get(URL_LOGIN).use { response ->
                if (!response.isSuccessful) return AuthResult(false, "站点暂不可用（${response.code}）", true)
                response.body?.string().orEmpty()
            }
            val csrf = CSRF_RE.find(loginPage)?.groupValues?.getOrNull(1)
                ?: return AuthResult(false, "未找到安全校验，请手动登录", true)

            val captchaBytes = get(URL_CAPTCHA).use { response ->
                if (!response.isSuccessful) return AuthResult(false, "验证码获取失败", true)
                response.body?.bytes() ?: ByteArray(0)
            }
            if (captchaBytes.isEmpty()) return AuthResult(false, "验证码为空，请手动登录", true)

            val code = recognizeCaptcha(captchaBytes)
            if (code == null) {
                last = "验证码识别失败"
                return@repeat
            }

            val body = FormBody.Builder()
                .add("user", user)
                .add("pass", pass)
                .add("captcha", code)
                .add("csrf", csrf)
                .build()
            val json = post(URL_LOGIN_API, body).use { response ->
                if (!response.isSuccessful) return AuthResult(false, "登录请求失败（${response.code}）", true)
                response.body?.string().orEmpty()
            }
            val parsed = runCatching { JSONObject(json) }.getOrNull()
            val resultCode = parsed?.optInt("code", -99) ?: -99
            val message = parsed?.optString("msg").orEmpty()
            when {
                resultCode == 1 -> {
                    val ok = verifyBlocking()
                    return if (ok) AuthResult(true, "登录成功")
                    else AuthResult(false, "登录已提交但会话校验失败", true)
                }
                resultCode == 10 -> return AuthResult(false, message.ifBlank { "需要动态验证码" }, true)
                resultCode == -1 && message.contains("验证码") -> last = message
                else -> last = message.ifBlank { "账号或密码错误" }
            }
            if (attempt < MAX_CAPTCHA_TRIES - 1) Thread.sleep(700)
        }
        return AuthResult(false, last, true)
    }

    private fun verifyBlocking(): Boolean {
        if (cookieManager.getCookie(SITE)?.isBlank() != false) return false
        return try {
            get(URL_HOME, quick = true).use { response ->
                val body = response.body?.string().orEmpty()
                response.isSuccessful &&
                    !body.contains("location.href='login'") &&
                    (body.contains("退出登录") || body.contains("apisub.php?act=logout"))
            }
        } catch (_: Exception) {
            false
        }
    }

    private fun recognizeCaptcha(png: ByteArray): String? {
        val dataUrl = "data:image/png;base64," + Base64.encodeToString(png, Base64.NO_WRAP)
        for (model in OCR_MODELS) {
            val payload = JSONObject().apply {
                put("model", model)
                put("temperature", 1)
                put("max_tokens", 300)
                put(
                    "messages",
                    JSONArray().put(
                        JSONObject().apply {
                            put("role", "user")
                            put(
                                "content",
                                JSONArray()
                                    .put(
                                        JSONObject().put(
                                            "type", "image_url"
                                        ).put("image_url", JSONObject().put("url", dataUrl))
                                    )
                                    .put(
                                        JSONObject().put("type", "text")
                                            .put("text", "这是图形验证码，只输出图片中的4位字符，区分大小写，不要解释。")
                                    )
                            )
                        }
                    )
                )
            }
            val body = payload.toString()
                .toRequestBody(JSON_MEDIA)
            val request = Request.Builder()
                .url(URL_KIMI)
                .header("Authorization", "Bearer ${BuildConfig.KIMI_API_KEY}")
                .post(body)
                .build()
            val text = runCatching {
                client.newCall(request).execute().use { response ->
                    if (!response.isSuccessful) return@use ""
                    response.body?.string().orEmpty()
                }
            }.getOrDefault("")
            val content = runCatching {
                JSONObject(text).optJSONArray("choices")
                    ?.optJSONObject(0)
                    ?.optJSONObject("message")
                    ?.optString("content").orEmpty()
            }.getOrDefault("")
            val token = CAPTCHA_CHARS.findAll(content).map { it.value }.joinToString("").take(4)
            if (token.length == 4) return token
        }
        return null
    }

    // ------------------------------------------------------------------ http helpers

    private fun get(url: String, quick: Boolean = false): okhttp3.Response {
        val request = Request.Builder()
            .url(url)
            .header("User-Agent", MOBILE_UA)
            .header("Accept", "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8")
            .header("X-Requested-With", "XMLHttpRequest")
            .header("Referer", URL_LOGIN)
            .get()
            .build()
        return (if (quick) quickClient else client).newCall(request).execute()
    }

    private fun post(url: String, body: FormBody): okhttp3.Response {
        val request = Request.Builder()
            .url(url)
            .header("User-Agent", MOBILE_UA)
            .header("Accept", "application/json,text/plain,*/*")
            .header("X-Requested-With", "XMLHttpRequest")
            .header("Origin", SITE)
            .header("Referer", URL_LOGIN)
            .post(body)
            .build()
        return client.newCall(request).execute()
    }

    /** Rewrite session cookies as SameSite=None so they also work in same-site iframes. */
    private fun persistSessionCookies() {
        val host = SITE.toHttpUrl()
        val raw = cookieManager.getCookie(SITE).orEmpty()
        if (raw.isBlank()) return
        raw.split(';').map { it.trim() }.filter { it.contains('=') }.forEach { pair ->
            val name = pair.substringBefore('=')
            val value = pair.substringAfter('=', "")
            cookieManager.setCookie(host.toString(), "$name=$value; Path=/; Secure; SameSite=None")
            // Keep the original host-only variant for top-level navigation as well.
            cookieManager.setCookie("https://skyriver.icu/", pair)
        }
        cookieManager.flush()
    }

    private inner class BrowserCookieJar : CookieJar {
        override fun loadForRequest(url: HttpUrl): List<Cookie> {
            val raw = cookieManager.getCookie(url.toString()).orEmpty()
            if (raw.isBlank()) return emptyList()
            return raw.split(';').mapNotNull { part ->
                Cookie.parse(url, part.trim())
            }
        }

        override fun saveFromResponse(url: HttpUrl, cookies: List<Cookie>) {
            cookies.forEach { cookie -> cookieManager.setCookie(url.toString(), cookie.toString()) }
            cookieManager.flush()
        }
    }

    companion object {
        private const val PREFS = "site_auth"
        private const val KEY_USER = "site_user"
        private const val KEY_PASS = "site_pass"
        private const val KEY_AUTO = "site_auto"
        private const val MAX_CAPTCHA_TRIES = 3
        private const val SITE = "https://skyriver.icu"
        private const val URL_HOME = "$SITE/index/index"
        private const val URL_LOGIN = "$SITE/index/login"
        private const val URL_LOGIN_API = "$SITE/apisub.php?act=login"
        private const val URL_CAPTCHA = "$SITE/captcha.php"
        private const val URL_KIMI = "https://api.moonshot.cn/v1/chat/completions"
        private const val MOBILE_UA =
            "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36"
        private val OCR_MODELS = listOf("kimi-k3.1-pro", "kimi-k2.6")
        private val JSON_MEDIA = "application/json; charset=utf-8".toMediaType()
        private val CSRF_RE = Regex("\"csrf\"\\s*:\\s*\"([a-f0-9]{32,})\"")
        private val CAPTCHA_CHARS = Regex("[A-Za-z0-9]")
    }
}
