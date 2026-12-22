# Keep every method exposed to the WebView bridge.
-keepclassmembers class com.skyriver.glass.** {
    @android.webkit.JavascriptInterface <methods>;
}
# Keep bridge class names referenced from injected JS.
-keep class com.skyriver.glass.GlassBridge { *; }
