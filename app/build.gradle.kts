import java.util.Properties

val props = Properties().apply {
    rootProject.file("gradle.properties").inputStream().use { load(it) }
}
val localProps = Properties().apply {
    val f = rootProject.file("local.properties")
    if (f.isFile) f.inputStream().use { load(it) }
}
val kimiApiKey: String = (
    localProps.getProperty("kimi.apiKey")?.takeIf { it.isNotBlank() }
        ?: System.getenv("KIMI_API_KEY")?.takeIf { it.isNotBlank() }
        ?: props.getProperty("kimi.apiKey", "")
    ).trim().replace("\\", "\\\\").replace("\"", "\\\"")

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = props.getProperty("glass.namespace", "com.skyriver.glass")
    compileSdk = 37

    defaultConfig {
        applicationId = props.getProperty("glass.applicationId", "com.skyriver.glass")
        minSdk = 24
        targetSdk = 37
        versionCode = (props.getProperty("glass.versionCode") ?: "1").toInt()
        versionName = props.getProperty("glass.versionName", "1.0.0")
        compileSdkMinor = 0
        buildConfigField("String", "KIMI_API_KEY", "\"$kimiApiKey\"")
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            isDebuggable = false
            isShrinkResources = false
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            // Debug signing so a release APK can be installed for personal use.
            // Replace with a real keystore for store distribution.
            signingConfig = signingConfigs.getByName("debug")
        }
    }

    buildFeatures {
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.swiperefreshlayout:swiperefreshlayout:1.1.0")
    implementation("androidx.browser:browser:1.8.0")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("com.google.android.material:material:1.12.0")
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
}
