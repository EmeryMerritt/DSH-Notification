# 测试说明

## 自动化测试

```powershell
cd I:\LIFECRAFT\plugin\DSH-Notification
$env:DSH_NOTIFICATION_TEST_ROOT = 'I:\LIFECRAFT\data\dsh-notification\test-tmp'
npm run build
node --test test/*.test.mjs
node test/pack-check.mjs
```

可选地在 Electron Node 模式下运行 `test/cordis.integration.mjs`（不启动或修改 DSH，只导入已安装 Cordis）：它会验证观察器以 `prepend` 排在已注册 UI 应答者之前、调用 `next()` 后 UI 仍决定结果、去重生效，以及插件 fiber 释放后监听器被移除。

库测试使用 Node 内置 `node:test` 与临时目录，覆盖：

- 配置默认值、类型/范围/路径字符校验、并发保存、原子替换、损坏 JSON 备份、字段级恢复；
- 真实事件契约对应适配器：完成原因过滤、按轮去重、子智能体忽略、开关、确认 waterfall 原样 `next()` 委派、确认去重；
- 管理器：默认/自定义/静音模式、Toast 静音标记、图标选择开关、无效路径/解码失败回退、系统权限关闭/服务不可用记录、确认抢占完成、重复保护、诊断不含路径/正文；
- HTTP 接口：认证头/内容类型守卫、持久化后重读、试听/停止/测试、允许资源、路径穿越拒绝、请求体上限、错误代码。

## Windows 原生集成

```powershell
cd I:\LIFECRAFT\plugin\DSH-Notification
$env:DSH_NOTIFICATION_TEST_ROOT = 'I:\LIFECRAFT\data\dsh-notification\test-tmp'
# 可选：指向你合法取得/自行生成的本地 MP3 测试夹具，不提交到仓库
$env:DSH_NOTIFICATION_TEST_MP3 = 'I:\LIFECRAFT\data\dsh-notification\test-media\tone-test.mp3'
node test/native.integration.mjs
```

此脚本会：

- 在临时目录用 Node 生成一段 0.55 秒正弦波 WAV（代码生成，不随仓库分发），验证文件头、路径错误与格式错误；
- 通过真实的 `scripts/audio-player.ps1` 播放 WAV，并读取回 `MediaPlayer.Volume`；若提供 `DSH_NOTIFICATION_TEST_MP3`，再验证 MP3 解码与音量；
- 启动真实的常驻 WinRT helper，确认 `ToastNotifier.Setting = Enabled`，发送带角色图标的静音中文 Toast 与无图标的默认音中文 Toast，并断言每次响应、Tag 与同一个 worker PID；同时确认 `HKCU\Software\Classes\AppUserModelId\DSH.Notification` 存在；
- 用真实的 worker + 音效播放器 + 管理器发送自定义音效通知、路径失效后的默认音回退通知，以及“帧头合法但解码损坏的 MP3”回退通知（`AUDIO_DECODE_FAILED`），并检查诊断文件不含路径/正文。

未设置 MP3 环境变量时，MP3 播放子项会明确输出 `SKIP`；不会用假音频或伪造通过替代。

## 实机手动检查建议

1. 在 **Plugins** 中安装并启用插件；在左侧栏看到带角色头像的 **DSH Notification**，点击可看到完整设置面板。
2. 在面板中点击 **发送测试通知**：应看到标题 `DSH · 测试通知` 的 Windows Toast；按选择听到系统音 / 自定义音 / 静音。
3. 切换自定义音效，应用合法 MP3 或 WAV，点 **试听**；修改音量滑块后再次试听；清除引用/填错路径后应显示回退提示，并听到默认系统音；把模式改为静音后测试应无声。
4. 关闭总开关，发一轮普通对话：不应有自动完成提醒；重新启用后开启「对话完成通知」再完成一轮，应只收到一条 `DSH · 任务完成`。
5. 让 DSH 最小化或切到后台，再从另一窗口触发/等待一轮完成，确认通知仍出现。
6. 用需要确认的操作或 `ask_user_question` 触发等待卡片：应收到 `DSH · 等待确认`；普通回复里带问句不应触发该通知。
7. 退出并重新打开 DSH，确认设置保持；在 Plugins 中禁用插件后完成一轮，确认不再有通知。
8. 可选：在 Windows 通知设置中关闭 `DSH Notification`，面板应显示权限警告，测试按钮应报告失败而不是显示成功。

## 两种安装验证

正式分发的安装验证必须分开进行并留下输出：

- **A：本地目录安装**：通过 DSH 插件管理器移除已有 bundle 后，安装项目目录；确认已加载、侧栏/主面板/配置页占用者活跃、worker 路径在源码目录，并验证真实完成通知。
- **B：Tarball 独立安装**：再次移除后，以 `dist/dsh-notification-1.0.0.tgz` 为安装目标；确认 profile 中安装的是复制后的独立包（非指向源码目录的 junction），worker 实际执行该安装副本中的脚本，再验证已加载、槽位、图标和真实完成通知。

本版本的实际安装输出与验证结果见 [TEST_REPORT.md](TEST_REPORT.md)；若某一步受环境限制，应在该报告中明确标注，而不是用源码目录运行结果替代 tarball 安装结果。

## 截图与可见性限制

截图/桌面 UI 检查依赖当前会话的 Computer Use 授权。本次该应用的访问请求超时，未获授权，因此无法捕获真实运行界面截图，也没有用模拟 HTML 或假页面截图冒充插件界面。功能注册和工作线程已通过运行时与原生测试验证；实际界面的视觉审查限制记录在 [TEST_REPORT.md](TEST_REPORT.md)。
