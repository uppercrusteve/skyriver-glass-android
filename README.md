# 天河助手 · GlassShell

[![Android CI](https://github.com/uppercrusteve/skyriver-glass-android/actions/workflows/ci.yml/badge.svg)](https://github.com/uppercrusteve/skyriver-glass-android/actions/workflows/ci.yml)


两种模式（`app/src/main/assets/app.config.json` 的 `localApp` 切换）：

## 1. 天河助手（默认，localApp: true）

本地 HTML 应用（液态玻璃 UI），直连平台接口，**不需要登录网页、不受 Cloudflare 网页验证影响**。

- **乐跑 · 强国**：底栏单页，聚合乐跑与学习强国入口，分段切换；点击卡片在站内浏览器打开对应服务，自动登录、隐藏网页后台侧栏并适配手机宽度。
- **查进度**：输入网课账号密码 → `api.php?act=chadan` → 订单卡片（平台/状态/详情/备注）→ 一键「重刷」（`public_budan`，带确认弹窗）。最近查询的账号会保存。
- **接单**：需在「设置」填对接 UID + 密钥 KEY 后使用：余额（`getmoney`）、商品分类（`getclass`）、下单（`add`）、订单进度（`jdtb`）、暂停（`zt`）、提卷（`tj`）、改密（`xgmm`）。
- **设置**：站点账号（自动登录）/ UID / KEY / 对接ID(platform) / 接口域名（icu 推荐，失败自动切换备用域名）。

接口清单与字段见 `AGENTS.md`。

## 2. 网页壳模式（localApp: false）

WebView 打开 `startUrl`（默认 skyriver.icu），网页内容零改动，叠加液态玻璃层：
底部悬浮工具栏（后退/前进/刷新/分享/首页/菜单，自动隐藏、长按收成小球）、顶部进度条、
Cloudflare 验证页玻璃状态卡与主题化背景、Turnstile 容器玻璃边框、玻璃错误页。

> Cloudflare 的人机验证本身不会被绕过或自动完成，仍需用户手动完成。

## 构建与安装

JDK 17+、Android SDK Platform 37（Android 17）。已在 JDK 21 + Gradle 8.13 + AGP 8.13.2 + Kotlin 2.1.0 验证，targetSdk 37、Android 17 x86_64 模拟器实测。

仓库不包含 `local.properties`（本机 SDK 路径，已在 `.gitignore` 中忽略）：首次构建请用 Android Studio 打开项目自动生成，或设置环境变量 `ANDROID_HOME` / `ANDROID_SDK_ROOT` 指向已安装 SDK Platform 37 的 Android SDK。可选的视觉模型密钥通过本机 `local.properties` 的 `kimi.apiKey` 或环境变量 `KIMI_API_KEY` 注入，不会写入仓库。

```bash
gradlew.bat assembleDebug     # Windows
./gradlew assembleDebug       # macOS / Linux
# 产物：app/build/outputs/apk/debug/app-debug.apk
```

首次构建需联网下载依赖；`services.gradle.org` 慢时可把 `gradle/wrapper/gradle-wrapper.properties`
的 `distributionUrl` 换成 `https://mirrors.cloud.tencent.com/gradle/gradle-8.11.1-all.zip`。

## 换站点 / 复用

1. `assets/app.config.json`：`localApp`、`startUrl`、`allowedHosts`。
2. 本地 App 的接口与页面：`assets/app/`（index.html / app.css / app.js）。
3. 网页壳模式的注入层：`assets/glass/`（overlay.css / overlay.js / error.html）。
4. 应用名：`res/values/strings.xml`；应用 id：`gradle.properties`。

## 目录

```
app/src/main/java/com/skyriver/glass/   壳（WebView、导航、下载/上传/全屏、JS 桥、注入器）
app/src/main/assets/app/                天河助手本地应用
app/src/main/assets/glass/              网页壳模式的液态玻璃层
app/src/main/assets/glass/error.html    玻璃错误页
preview/index.html                      桌面预览（调玻璃层样式）
tools/cf-probe.mjs                      WebView 调试探针（查 CF 验证页点击命中）
docs/lerun-strongnation.md              乐跑 · 强国单页二次开发与验证记录
```

> 原始真机/模拟器验证截图未随本仓库发布（避免公开界面中的账号、UID 或订单信息）；`docs/` 保留文字说明。

## 调试

- Debug 包已开 WebView 调试：电脑 Chrome 打开 `chrome://inspect`。
- 本地 App 的 API 请求失败时先看「设置 → 测试余额接口」的提示（uid/key 错误会返回 `uid和key不能为空` / `密匙错误或接口未开通`）。

## 许可

本项目原创代码以 MIT License 发布，见 [LICENSE](LICENSE)。Gradle Wrapper、AndroidX 等第三方组件与外部服务的条款见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
