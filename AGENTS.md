# AGENTS.md — 交接说明（给继续工作的 agent）

先读 `README.md` 了解结构与构建。本文件记录现状、接口清单、设计决策与下一步。

## 产品形态（2026-12-14 更新）

`localApp: true` 的本地应用新增底栏单页 **乐跑 · 强国**（`view-lerun`）：
乐跑与学习强国服务在同一个页面用分段控件切换，点击卡片进入 `ServiceActivity`。

`ServiceActivity` 是带工具栏/进度/刷新的站内浏览器：
- 打开前先用 CookieManager 检查站点会话；
- 无会话时用 `SiteAuthManager` 自动登录（Kimi 视觉模型识别图形验证码）；
- 自动登录失败会落到站点登录页，用户可手动过 CF/验证码；
- 页面加载后注入移动端 reader CSS，隐藏站点侧栏/顶栏、修掉横向溢出并提高输入字号；
- 支持上传、下载、桌面/手机 UA 切换、站点首页。

| 模式 | 说明 |
|---|---|
| `localApp: true`（当前默认） | **天河助手**：本地 HTML 应用（`assets/app/`），液态玻璃 UI，直连平台 `api.php`。网课查进度/补刷不走网页；乐跑/强国走站内浏览器。 |
| `localApp: false` | 原网页壳：WebView 打开 `startUrl`，注入液态玻璃层（工具栏/CF 状态卡等）。保留作备用。 |

## 接口清单（已验证）

域名（任选，均能直连 API，HTML 页面才有 CF 挑战；API POST 不受影响）：
`https://skyriver.icu`（推荐）、`https://www.skyriver.top`、`https://yyds.skyriver.top`

响应统一：`{ code, data, msg }`，`code === 1` 成功；`code === -2` 认证失败（uid/key 错误或接口未开通）。

### 客户查进度 / 补刷（无需 uid/key）

| 接口 | 参数 | 说明 |
|---|---|---|
| `POST /api.php?act=chadan` | `username`, `pass` | 查该网课账号名下订单。返回 `data[]`：`id, ptname, school, user, kcname, addtime, status, process, remarks, updatetime, courseStartTime/EndTime, examStartTime/EndTime`。账号不存在时也返回 `code:1` + 空数组。 |
| `POST /api.php?act=public_budan` | `id`, `username`, `pass`, `confirmed:"1"` | 申请重刷。`msg` 为结果文案。 |

### 对接 API（需要 uid + key，见设置页）

认证参数：`uid`（平台分配的数字 UID）+ `key`（平台分配的密钥，由用户在设置页自行填写，不随仓库提供）。

| act | 参数 | 返回 |
|---|---|---|
| `getclass` | 认证 | 商品列表 `data[]`：`cid, name, price, content, fenlei, fenleiname` |
| `get` | `user, pass, platform, school` | 课程 `data[]`：`id, name` |
| `add` | `user, pass, platform, school, kcname, kcid` | `data.id` = 上游订单号 yid |
| `jdtb` | `pass, username, kcid, kcname, noun`(=platform) | `status, process, remarks` |
| `budan` | `id`(=yid) | 成功/失败 |
| `zt` | `id`(=yid) | 暂停 |
| `tj` | `school, user, password, exam_id, yid` | 提卷 |
| `xgmm` | `id`(=yid), `newpass` | 改密 |
| `getmoney` | 认证 | `data` = 余额 |

来源：用户提供的「丸子对接天河自定义配置」截图 + `/get` 公共查单页源码（`api.php?act=chadan / public_budan`）。

### 接单流程：先查课，再交单（三步）

1. **第 1 步 选择商品**：搜索/分类里点「选择」。选中后「对接ID」自动填为该商品的分类 `fenlei`（用户手动改过则不覆盖）。
2. **第 2 步 查课**：填网课账号、密码、**学校（必填）**，调 `get`（`user, pass, platform, school`）。
   - 学校为空时接口返回「所有项目不能为空」；学校名用于匹配平台项目，例如「西安工业大学」。
   - 商品自带学校列表时学校为下拉框。返回的课程显示为可勾选列表（支持全选）。
   - 查不到时可「手动填写课程」（课程名称 + 课程ID）。
3. **第 3 步 交单**：显示商品、单价、已选课程数与合计；确认后按课程逐条调 `add`（顺序提交），逐条显示成功/失败与订单号，并刷新余额。

`get` 的返回字段按丸子配置为 `id`（课程ID）和 `name`（课程名称）；用假账号实测返回「登录失败, 原因:密码错误,账号冻结」，说明参数已正确。

### 商品动态表单（下单页必须支持）

`getclass` 返回的商品带有两段 JSON，决定下单表单的长相：

- `school`：`[{"label":"学校名","value":"提交值"}]` → 学校字段渲染为下拉框；空字符串/`[]` 则为普通输入框。
- `config`：字段数组，`type` 取值：
  - `input-number` / `slider`：数字输入，带 `min`/`max`/`defaultValue`，`value` 为参数名（如 `useTime`、`sleep`、`day`）；
  - `input`：文本（如 `score`、`duration`、`period`），`required` 标记必填；
  - `input-pair`：区间（如「考试随机错几个题」，填 `1-4`）；
  - `select` + `multiple:true` + `option_items[{label, flag_id}]`：多选标签，提交值为选中的 `flag_id` 用逗号拼接，参数名取 `value`（通常是 `remark`）。
- App 已按此渲染（`renderExtraFields`），提交时把这些字段**作为顶层 POST 参数**随 `add` 一起发送。
  ⚠️ 这是合理推断：平台文档接口 `api.php?act=doc` 对该账号返回空内容，尚未用官方下单页抓包确认；
  真实下单前建议先在网页下单一次并对比参数（下单会扣费，不要用真实订单做测试）。

### 商品搜索

`searchProducts`：按空格切分关键词，每个关键词都要出现在「商品名 + 分类 + 说明 + 备注 + ID + config 标签/选项文字」中（不区分大小写）。
商品共约 1 万条，搜索结果最多显示 80 条，分类视图最多 200 条。

### 关于乐跑 / 学习强国

通过测试 UID 拉取到的商品库（10716 条、35 个分类）全部是网课/继续教育平台（学习通、智慧树、U校园、国开、麦能等），
**没有乐跑、学习强国类商品**。对接方式是统一的（同样走 `add`），若平台给该账号开通其它品类，会自动出现在商品列表并按其 `config` 生成表单。

## 当前状态

| 项目 | 状态 |
|---|---|
| 天河助手本地 App（乐跑·强国/查进度/补刷/接单/设置） | ✅ 实现；Android 17（API 37）实测查询、订单卡片、重刷确认弹窗、设置页与乐跑·强国页均正常 |
| 对接 API（接单/余额/下单等） | ✅ 已用真实 uid+key 实测：余额、拉取商品（10716 条）、搜索、动态表单均正常；**未实际提交订单**（会扣费） |
| 商品模糊搜索 / 动态下单表单 | ✅ 实现并在模拟器验证 |
| 接单三步流程（选商品 → 查课 → 交单） | ✅ 实现并在模拟器验证；查课接口参数已确认；真实账号查课与真实交单待用户验证 |
| 网页壳模式（localApp:false） | ✅ 保留可用（玻璃层、CF 状态卡、错误页等） |
| Android 壳 | ✅ Kotlin，minSdk 24 / compileSdk 37 / target 37，JDK 21 + Gradle 8.13 + AGP 8.13.2 + Kotlin 2.1.0 编译通过 |
| iOS | ❌ 未做 |

## 关键实现

- 本地 App 用 `file:///android_asset/app/index.html` 加载；`MainActivity` 在 `localApp` 时开启
  `allowUniversalAccessFromFileURLs`（file:// 页面才能 fetch https API），`allowFileAccess=true`，
  导航策略放行 `file://`；系统栏随 `setBarTheme()` 与页面主题联动。
- `OverlayInjector.inject()` 在 `localApp` 时直接返回（本地 App 自带玻璃 UI，不注入工具栏）。
- API 调用带域名 failover：先试设置里的域名，失败自动换 icu → www.top → yyds.top，成功后记住。
- 设置与最近账号存 `localStorage`（`th_settings` / `th_accounts`）。
- 对接 API 的 `platform`（对接ID）在设置里配置；`jdtb` 的 `noun` 参数即 platform（丸子配置截图里特别标注过默认值是错的）。

## 已踩过的坑

- **隐藏态遮罩拦截触摸**：`.__gls-scrim`/`.__gls-sheet` 关闭态必须 `pointer-events:none; visibility:hidden`，
  只在 `data-gls-on="1"` 时接收触摸。曾导致整页点击失效（用户以为 CF 验证点不了）。
- **玻璃材质自适应**：用 `document.elementsFromPoint` 取工具栏**正下方**的页面元素（穿透覆盖层），
  向上找第一个不透明背景色；同一元素「底色+水印图」以底色为准；纯图片背景视为未知保持烟熏玻璃。
  不要用 `elementFromPoint`（会被玻璃层自己挡住）。
- **CF 状态卡**放工具栏上方，不要放顶部（会盖住挑战页标题）。
- API 37 用 `aosp_atd` 镜像 + 2 核/3GB 最稳；Google APIs 镜像首次开机很慢。`screencap` 报 DMA 断言时改用 WebView DevTools `Page.captureScreenshot`。
- `local.properties` 是本机文件（`sdk.dir` 用正斜杠），不进压缩包。
- 站点网页自身有截断的 `bootstrap.min.js`，控制台报 `Unexpected end of input`，与壳无关。

## 下一步

1. 实测真实乐跑/强国下单（会扣费，建议先小额）。
2. 如需上架：`app/build.gradle.kts` 配正式签名（当前 release 用 debug 签名）。
3. 可选：服务页表格移动端列宽优化、订单列表下拉刷新、进度自动轮询。

## Android 17 / UI 说明

- 平台：compileSdk 37、targetSdk 37，AGP 8.13.2、Gradle 8.13；本地 SDK 的 `platforms/android-37` 是指向 `android-37.0` 的目录联接。
- 乐跑·强国页使用「Motion Deck」：通行证 Hero、环形纹理、最近使用胶囊、两列 Bento 服务卡；继承原有液态玻璃/大标题/胶囊语言。
- 主 WebView 与 ServiceActivity 仅在模拟器环境（`GlassApp.isEmulator()`）启用软件渲染层，规避 API 37 模拟器首帧/截图合成问题；真机恢复 `LAYER_TYPE_NONE` 硬件加速层。大面积卡片在 `perf-safe` 下关闭实时模糊，玻璃只保留在 Hero、分段和底栏等小面积组件。
- API 37 模拟器 `screencap` 可能报 `hasReadColorBufferDma`，用 WebView DevTools 的 `Page.captureScreenshot` 截图；ServiceActivity 需为软件层才能截取。

## 站点账号与自动登录

- 已移除 `assets/app/app.js` 内置默认站点账号与密码，由用户在设置页填写后保存至本机 `localStorage` 与 `SiteAuthManager` SharedPreferences。
- 视觉模型密钥不写入 `gradle.properties`，可通过本机未入库的 `local.properties`（`kimi.apiKey=...`）或环境变量 `KIMI_API_KEY` 在构建时注入 `BuildConfig.KIMI_API_KEY`。
- 站点登录接口 `apisub.php?act=login`，需要 `captcha` + 登录页内嵌 `csrf`。
- CORS 无关：自动登录走 OkHttp + WebView CookieManager；服务页在独立 Activity 顶层加载，内部 iframe 同站可正常带 Cookie。

## 验证命令

```bash
gradlew.bat assembleDebug            # 或 ./gradlew assembleDebug
node --check app/src/main/assets/app/app.js
node --check app/src/main/assets/glass/overlay.js
python -m http.server 8765 --bind 127.0.0.1   # 网页壳玻璃层预览
# API 自测：
# curl -s -X POST "https://skyriver.icu/api.php?act=chadan" -d "username=x&pass=x"
```
