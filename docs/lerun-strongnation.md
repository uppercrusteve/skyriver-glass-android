# 乐跑 · 强国单页 — 二次开发说明

## 交付物

- `天河助手_乐跑强国版.apk`（工作区根目录），versionName 1.2.0 / versionCode 3，compileSdk/targetSdk 37（Android 17），debug 证书签名。
- 源码：`app/src/main/assets/app/`（本地 App）、`GlassBridge.kt`、`SiteAuthManager.kt`、`ServiceActivity.kt`。

## 页面结构

底栏共 4 项：**乐跑·强国**、查进度、接单、设置。第一项为新增单页：

- 「Motion Deck」通行证 Hero：状态、账号、登录/重试、会话刷新；最近使用胶囊；两列 Bento 服务卡。
- 液态玻璃分段控件：乐跑 / 学习强国，同一页面切换，无新增底栏项。
- 乐跑 14 个入口，强国 4 个入口；部分入口附「订单列表 / 账号管理 / 工单」等二级链接。
- 所有入口经 `GlassBridge.openService()` 交给 `ServiceActivity`，不在主 WebView 里直接跳站点。

## 站内浏览器

`ServiceActivity`：

- 独立 Activity + 工具栏；返回优先回网页历史，无历史直接关闭。
- 进入前检查 CookieManager 会话；过期则自动登录。
- 自动登录：OkHttp 维持 CookieJar → 取登录页 csrf → 取验证码 → Kimi 视觉模型识别 → 提交登录 → 校验会话 → 写回 CookieManager。
- 自动登录失败落到站点登录页，用户可手动完成。
- `onPageCommitVisible` 与加载进度 `>= 35%` 时提前幂等注入 reader CSS（`onPageFinished` 兜底刷新）：隐藏站点后台侧栏/顶栏、最大化内容区、禁横向溢出、表格可横滑、输入框 16px 防缩放。
- 支持刷新、上传、下载、手机/电脑 UA 切换、站点首页。
- 菜单「在浏览器打开」仅在需要时外跳。

## 性能与 UI 调整

- 主 WebView 与 ServiceActivity 仅在检测到模拟器（`GlassApp.isEmulator()`）时使用软件层（规避 API 37 模拟器首帧不提交及支持 DevTools 截图），真机恢复 `LAYER_TYPE_NONE` 硬件加速层。
- 首帧 nudge：页面完成后在左上角派发无害的触摸，避免空白首屏。
- `perf-safe` 模式：关闭卡片大面积实时模糊、降低壁纸 blur、暂停壁纸动画；保留玻璃配色。
- 服务卡片 `content-visibility:auto`，解决滚动长列表绘制成本。
- 状态检测 5 秒兜底、15 秒内不重复检测。
- 修正系统栏深/浅色与主题联动；底栏 4 项宽度自适应。

## 测试记录（Android 17 / API 37 模拟器，1080×2400）

- 自动登录（视觉验证码）→ 会话安全状态；深浅主题、最近使用、两列布局正常。
- 雷电乐跑、KDB、图图强国、军职在线页面打开与 reader 适配正常。
- 乐跑/强国分段切换、服务卡片、二级订单链接、底栏四项、深浅主题、设置页均正常。
- 交付前未提交真实付费订单。
- API 37 的 `adb screencap` 有 DMA 断言，本次 UI 截图使用 WebView DevTools `Page.captureScreenshot`。

## 构建

```bash
./gradlew assembleRelease
# 产物 app/build/outputs/apk/release/app-release.apk
```

站点账号与视觉模型密钥位置见根目录 `AGENTS.md`。
