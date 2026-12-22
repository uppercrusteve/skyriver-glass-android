package com.skyriver.glass

import android.app.Application
import android.os.Build
import android.webkit.WebView

class GlassApp : Application() {
    lateinit var config: GlassConfig
        private set

    override fun onCreate() {
        super.onCreate()
        config = GlassConfig.load(this)
        // Inspect the WebView (and the injected glass layer) with chrome://inspect on debug builds.
        if (BuildConfig.DEBUG) WebView.setWebContentsDebuggingEnabled(true)
    }

    companion object {
        fun isEmulator(): Boolean {
            val fp = Build.FINGERPRINT.lowercase()
            val hw = Build.HARDWARE.lowercase()
            val model = Build.MODEL.lowercase()
            val prod = Build.PRODUCT.lowercase()
            val dev = Build.DEVICE.lowercase()
            return hw.contains("ranchu") ||
                hw.contains("goldfish") ||
                fp.startsWith("generic") ||
                fp.contains("emu") ||
                fp.contains("sdk_") ||
                model.contains("emulator") ||
                model.contains("built for x86") ||
                model.contains("built for arm") ||
                prod.startsWith("sdk") ||
                prod.contains("emulator") ||
                dev.startsWith("emu") ||
                Build.MANUFACTURER.contains("Genymotion", ignoreCase = true)
        }
    }
}
