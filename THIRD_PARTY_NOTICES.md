# Third-Party Notices

本项目原创代码以 MIT License 发布（见 `LICENSE`）。以下第三方组件/服务**不适用** MIT 许可，仍受其各自条款约束：

- **Gradle Wrapper**：`gradlew`、`gradlew.bat`、`gradle/wrapper/gradle-wrapper.jar` 属于 Gradle 项目，Copyright Gradle, Inc.，以 Apache License 2.0 发布。
- **构建期依赖**（由 Gradle 从 Maven 仓库拉取，不随仓库提交）：Kotlin 标准库与 Gradle 插件（Apache-2.0）、AndroidX Core KTX / AppCompat / Activity / SwipeRefreshLayout（Apache-2.0）、AndroidX Browser / WebKit（Apache-2.0）、Material Components for Android（Apache-2.0）、OkHttp（Apache-2.0）。各组件版权归其各自作者所有。
- **外部服务**：应用连接 `skyriver.icu`、`www.skyriver.top`、`yyds.skyriver.top`（站点登录、查单、下单等），并在自动登录时调用 Moonshot/Kimi 视觉模型接口（`api.moonshot.cn`）识别图形验证码。这些服务的可用性、数据与使用规则由相应提供方决定；仓库不包含任何站点账号、密码、对接密钥或模型 API key。
- Android、Google Play 等名称为其各自权利人商标。
