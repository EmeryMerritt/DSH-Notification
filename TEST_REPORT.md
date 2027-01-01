# DSH Notification 测试报告

> **版本说明：** 第 1–8 节保留 2026-12-22 的 v1.0.0 / DSH 0.3.0-rc.4 实测记录；**v1.1.0 / DSH 0.4.0-rc.2 的最新兼容性升级与实测结果见第 9 节**。历史章节中的截图、最小化与真实审批卡片等验证边界仍然有效，不因升级而宣称已消除。

- 测试日期：2026-12-22（Asia/Shanghai）
- 被测版本：`dsh-notification@1.0.0`
- DSH：`0.3.0-rc.4`（Desktop，Electron 44.11.5，Node 24.22.3，Windows PowerShell 5.1）
- 项目目录：`I:\LIFECRAFT\plugin\DSH-Notification`
- 插件数据目录：`I:\LIFECRAFT\data\dsh-notification`（测试媒体与临时工具也仅在该数据区，不进入仓库）

## 1. 总体结论

**代码、原生通知/音频组件、插件安装与真实 DSH 完成事件的自动提醒已实际验证通过。** 仍有以下验证限制，不用推断代替实测：

1. 当前会话的 Computer Use 访问 DSH 应用的请求超时，未获授权，因此**没有实机截图、没有用鼠标逐项点击 UI**，也未用模拟页面冒充截图。已通过 UX 专家对代码/真实槽位/主题 token 做两轮审查并修复可操作问题。
2. 未直接验证“把 DSH 窗口最小化”的屏幕状态。通知由独立于窗口的 Windows 原生 WinRT 平台发送；实际真实轮次完成时已收到平台接受记录，但本报告不把“未最小化运行”写成“已实机验证最小化”。
3. 当前会话审批策略是 `never`（用户设定，本次没有为测试修改它），也没有可直接调用的 `ask_user_question` 以制造真实等待卡片。**确认通知的真实 DSH Cordis 运行时事件层（prepend 顺序、原样 `next()`、去重、释放）已验证；真实桌面审批卡片出现→Toast 的端到端画面未实测。**
4. 没有退出并重新启动整个 DSH Desktop 进程（会中断当前会话）。设置的持久化已通过真实“插件禁用→重新启用→新 worker 读取 settings.json→真实轮次使用 custom”验证。
5. 音频“默认/自定义/静音”和音量已在原生 WPF/Toast 参数与回读层面验证；**没有做录音设备回采或声学主观测听**。

## 2. 自动化测试结果

### 2.1 Node 单元测试

命令：`node --test test/*.test.mjs`

结果：**20 / 20 通过**，约 0.2 秒。

| 文件 | 覆盖 | 结果 |
| --- | --- | --- |
| `test/config-settings.test.mjs` | 默认值、严格配置校验、并发串行保存、原子写入后重读、损坏 JSON 备份/恢复、字段级恢复 | 5/5 通过 |
| `test/events.test.mjs` | 真实事件名/参数形状适配、prepend/global 选项、完成原因过滤、按轮去重、开关、确认观察器始终 `next()`、跨事件 callId 去重、观察器故障隔离 | 5/5 通过 |
| `test/manager.test.mjs` | 三音效模式、Toast 静音标志、图标开关、路径无效/解码失败回退、权限关闭/服务不可用、确认抢占完成、重复保护、诊断字段脱敏 | 10/10 通过 |
| `test/http-api.test.mjs` | DSH 认证载体之上的状态/配置/试听/停止/测试/白名单图片路由、CSRF 头与 JSON 类型守卫、64 KiB 上限、错误信封 | 1 个综合测试全部断言通过 |

### 2.2 真实 DSH Cordis 运行时集成

命令（Electron 的 Node 模式，只读导入已安装 DSH 的 Cordis）：

```powershell
$env:ELECTRON_RUN_AS_NODE='1'
& $env:DSH_NODE_EXECUTABLE I:\LIFECRAFT\plugin\DSH-Notification\test\cordis.integration.mjs
```

实际输出：

```text
PASS real Cordis integration: prepend order, waterfall delegation, dedupe, durable event, fiber disposal
```

该测试先注册“官方 UI 应答者等价”的终端 waterfall listener，再挂载本插件观察器（模拟插件晚于 UI 加载），证明：

- 本插件的观察器以真实 `prepend` 排在已注册应答者之前，但返回的仍是 UI 应答者的结果（`allowed-once` / `{answers:[]}`），未抢占决定权；
- 若观察器不调用 `next()`，UI 应答者不会执行；实际调用且只调用一次；
- 同一 `callId` 经 `approval/request` 与 `user-questions/request` 两个真实路径只入队一次确认提醒；
- `root.emit('session/event', ...)` 的重复完成事件只入队一次，aborted 轮次不入队；
- `fiber.dispose()` 后三个观察器全部移除，UI 应答者仍正常工作。

### 2.3 真实 Windows 原生集成

命令：

```powershell
$env:DSH_NOTIFICATION_TEST_ROOT='I:\LIFECRAFT\data\dsh-notification\test-tmp'
$env:DSH_NOTIFICATION_TEST_MP3='I:\LIFECRAFT\data\dsh-notification\test-media\tone-test.mp3'
node test/native.integration.mjs
```

结果：**PASS**。关键实测输出：

```text
NATIVE WPF playback — WAV and volume readback
  wav: {"ok":true,"format":"wav","durationMs":550,"volume":0.37}
NATIVE WPF playback — MP3 and volume readback
  mp3: {"ok":true,"format":"mp3","durationMs":1045,"volume":0.62}
NATIVE persistent WinRT notification worker
NATIVE Chinese Toast with custom character icon and silent system sound
  toast: {"setting":"Enabled","ok":true,"rendered":{"titleLength":10,"bodyLength":19,"silent":true,"hasIcon":true}}
NATIVE Chinese Toast with Windows default sound and no custom icon
  toast: {"setting":"Enabled","ok":true,"rendered":{"titleLength":10,"bodyLength":17,"silent":false,"hasIcon":false}}
NATIVE end-to-end NotificationManager with real worker and WPF audio
  custom result: {"kind":"turn","ok":true,"toast":"shown","reason":null,"soundMode":"custom","soundPlayed":true,"fallback":false,...}
  fallback result: {"kind":"confirm","ok":true,"toast":"shown","reason":null,"soundMode":"default","soundPlayed":false,"fallback":true,"fallbackReason":"NOT_FOUND",...}
  decoder fallback result: {"kind":"turn","ok":true,"toast":"shown","reason":null,"soundMode":"default","soundPlayed":false,"fallback":true,"fallbackReason":"AUDIO_DECODE_FAILED",...}
PASS native integration: real WinRT Toast, persistent worker, WAV, MP3, custom/default/invalid-path/decoder-fallback, AUMID registry
```

补充说明：

- 测试 WAV 由 `native.integration.mjs` 在临时目录用代码生成 0.55 秒正弦波；测试 MP3 是用本地仅测试用途的编码器生成的 1 秒 523.25 Hz 正弦波（存放在插件数据区，**不在仓库**）。两者都是纯测试信号，无第三方版权音频；测试结束删除临时目录。
- 通知 worker 发出的 `rendered` 来自真实 Windows Runtime `ToastNotification.Show()` 调用后的返回；worker 的 PID 在连续通知间相同，`restartTimes.length === 1`，证明没有每条通知重新初始化服务。
- 真实损坏 MP3（合法 MPEG 帧头 + 垃圾数据）通过文件头预检，但 WPF 实际解码失败返回 `AUDIO_DECODE_FAILED`；管理器随后自动发送 `silent:false` 的默认音 Toast，结果为 `toast:"shown", soundMode:"default", fallback:true`。
- 原生测试确认当前用户注册表 `HKCU\Software\Classes\AppUserModelId\DSH.Notification` 存在，包含显示名 `DSH Notification` 与角色图标路径。

### 2.4 打包与隐私检查

命令：`node test/pack-check.mjs`

实际输出：

```text
PASS pack check: dsh-notification@1.0.0, 30 packed files, no audio/personal paths/runtime data
```

检查项：清单/导出/engines；必需运行时与文档文件；`./icon` ≤ 256 KiB 且为有效 RGBA PNG；原图 SHA-256 保持 `b9118623808e62cde81ecd52fcb1b4156ef9b892a731c70433c66cc6098875c6`；无 `.mp3/.wav` 等音频、无密钥文件、无用户主目录绝对路径或账号标识；npm 实际 `--dry-run --json` 打包清单不含 `test/`、`data/` 或允许范围外文件。

## 3. 真实 DSH Desktop 安装与端到端验证

### 3.1 安装

使用 DSH 插件管理器的正规流程（未手改 profile 的 `package.json`/`cordis.patch.yml`）：

```json
{"stage":"enable","target":"dsh-notification","enabled":true,"changed":true,"application":"applied","bundle":"dsh-notification","version":"1.0.0","warnings":[]}
```

安装后实时 `cordis_inspect` 结果：

- Host 行：`include:dsh-notification` / 模块 `dsh-notification`；
- Client 活跃占用者：
  - `sidebar.panellist`：`{ registrant:"dsh-notification", id:"dsh-notification", order:40, active:true }`；
  - `main`：`{ registrant:"dsh-notification", key:"dsh-notification", active:true }`；
  - `plugins.row.config`：`{ registrant:"dsh-notification", key:"dsh-notification#dsh-notification", active:true }`；
- 安装后在运行进程中观察到唯一的 `scripts/notification-worker.ps1` 常驻 PowerShell 进程。

### 3.2 真实完成事件运行记录

`I:\LIFECRAFT\data\dsh-notification\diagnostics.jsonl` 来自已安装的 Host 进程，而不是手工写入：

| 本地时间 | 当时配置/状态 | 实际诊断记录（节选） | 说明 |
| --- | --- | --- | --- |
| 2026-12-22 21:24:35.878 | 首次安装，默认 Windows 通知音；worker PID 6620（自 21:20:11 未更换） | `{"kind":"turn","ok":true,"toast":"shown","reason":null,"soundMode":"default","soundPlayed":false,"fallback":false}` | 第一轮真实回复正常完成后自动触发，仅一条；DSH 后续轮次继续正常工作 |
| 2026-12-22 21:27:18.897 | 写入并重载配置 `soundMode:"custom"`、WAV 路径、`volume:32`；禁用→启用后新 worker PID 13016（21:26:49 创建） | `{"kind":"turn","ok":true,"toast":"shown","reason":null,"soundMode":"custom","soundPlayed":true,"fallback":false}` | 真实完成事件使用已持久化的自定义 WAV 引用并实际启动播放器；Windows 通知平台 `LastNotificationAddedTime` 换算为本地 `2026-12-22 21:27:18`，与诊断时间吻合；worker 在真实使用中保持同一 PID 13016 |
| 第三轮结束期间 | 通过插件管理器将 `include:dsh-notification` 设为 disabled；无 worker 进程 | 完成后诊断仍为 **2 条**，无新增；`sidebar.panellist` 中该插件占用者消失 | **禁用插件后真实完成事件停止发送通知**，并且监听器/worker 已清理 |
| 之后重新启用 | 禁用期间把 `settings.json` 恢复为默认音、空路径、音量 70；重新 enabled 后新 worker PID 28124，占用者重新 active | 诊断保持 2 条直到下一轮；设置文件逐项为默认值 | 插件重载后从持久化文件恢复；最终交付状态为启用且默认设置 |

### 3.3 真实 Windows 通知平台记录

- `HKCU\Software\Microsoft\Windows\CurrentVersion\Notifications\Settings\DSH.Notification` 存在，`LastNotificationAddedTime` 在真实 worker/通知后更新；原生集成时换算为 `2026-12-22 21:25:26`，第二轮真实完成事件后更新为 `2026-12-22 21:27:18`（FILETIME 134424196389032972），与 Host 诊断时间一致。
- 原生 worker `status` 返回 `setting:"Enabled"`；自定义静音 Toast 返回 `rendered.silent:true, hasIcon:true`；默认音无图标 Toast 返回 `rendered.silent:false, hasIcon:false`。
- 因此“原生通知平台接受并记录通知、中文标题/正文长度保持、图标和静音标志生效、单常驻 worker”为实测证据。屏幕上的像素外观未截图，见限制说明。

## 4. 用户测试清单逐项状态

| # | 测试项 | 状态 | 依据与边界 |
| --- | --- | --- | --- |
| 1 | DSH 正常完成一轮，是否出现通知 | **通过（运行记录/平台级）** | 真实 Host 诊断多条 `turn/toast:"shown"`（默认音、自定义 WAV、恢复默认；后续还有本地目录重装验证），Windows 平台时间更新；未截图 Toast 像素。 |
| 2 | DSH 进入后台/最小化完成一轮 | **未直接实测** | WinRT Toast 不依赖浏览器/DOM/窗口焦点；真实完成事件已触发 OS 平台通知。未把“后台/最小化”的窗口状态作为已观测事实。 |
| 3 | DSH 需要用户确认时出现通知 | **部分通过：真实事件层通过；实机审批卡片端到端未验证** | 真实 Cordis 运行时集成验证 `approval/request`、`user-questions/request` 的 prepend/next/去重/释放；真实审批卡片未触发（策略 `never`，未修改用户设置）。 |
| 4 | 同一轮只通知一次 | **通过** | 单元测试重复同轮/旧轮不新增；真实运行每轮仅有一条诊断，无重复。 |
| 5 | Windows 默认通知音 | **通过（平台标志级）** | 真实 WinRT Toast `rendered.silent:false` 且发送成功；未做声学回采。 |
| 6 | 自定义 MP3 | **通过（组件/播放器级）** | 真实 WPF 以 `format:"mp3"` 打开、播放至结束（1045 ms），音量回读 0.62；没有将 MP3 收入仓库。 |
| 7 | 自定义 WAV | **通过（真实 Host 端到端）** | 真实完成事件诊断 `soundMode:"custom", soundPlayed:true`；真实 WPF `opened/ended` 550 ms。 |
| 8 | 静音模式 | **通过（组件级）** | 管理器单元测试静音不调用音频、Toast `silent:true`；真实 WinRT worker 中文静音 Toast `rendered.silent:true`；没有单独在实机面板上点选静音并等待一个真实轮次。 |
| 9 | 音量控制 | **通过（属性回读）** | 真实 WPF 播放 WAV/MP3，`MediaPlayer.Volume` 回读 0.37/0.62 与输入 37/62% 一致；未测声压/主观响度。 |
| 10 | 更换音效后立即生效 | **通过（代码/单元/原生级），实机点击未观测** | HTTP `/config` 修改 `soundMode/audioPath/volume` 后在宿主调用 `audio.stop()`；管理器每条通知重新读取配置；真实设置文件重载后下一轮 switch 到 custom。 |
| 11 | 重启 DSH 后设置保留 | **部分通过** | 真实禁用→启用插件（新 worker）从 `settings.json` 恢复并生效；设置管理器重新实例化/损坏恢复测试通过；**完整退出并重启 DSH Desktop 未执行**。 |
| 12 | 禁用插件后停止通知 | **通过（真实 DSH）** | 禁用→真实轮次结束→诊断保持 2 条、worker 消失、slot 占用者消失；重新启用后恢复。 |
| 13 | 异常情况下 DSH 仍正常运行 | **通过（故障注入/实际损坏音频）** | 真实损坏 MP3 解码失败自动回退默认 Toast；无效路径回退；worker 不可用/系统关闭返回错误码并被隔离；设置损坏恢复；DSH 后续轮次继续运行。 |

## 5. 界面与体验审查

由独立子智能体 `ux-review` 对 `client.js`、locale、真实槽位契约和真实 DSH 主题 token 做了两轮只读审查（无截图、无鼠标实测）。已修复的实质问题：

- **M1/M1b**：引入草稿 revision token 与已保存配置 ref，保存回包不再吞掉更新的草稿；试听/测试前显式 flush 音量；输入/滑块不再被旧回包重置。进一步修复了复审发现的 **N1**：音量保存在途时再次拖动，上一笔返回后会通过 `volumeScheduleTick` 重新安排后一笔保存；**N2**：所有停止请求串行并让新试听/测试等待，旧停止不会清除或终止新试听。
- **M2**：断点改为页级容器查询 `@container dshn`，模式网格 `auto-fit minmax(180px,1fr)`，为 radio 圆点预留空间；适配 DSH 多栏 400px 中心列。
- **M3**：`plugins.row.config` 的 `page` 使用嵌入模式，不再重复宿主已有的面包屑/标题/大品牌头；`summary` 保持一行文本；嵌入页去掉双层高度/滚动与重复内边距。
- **M4**：状态/文件说明文字改用 `label-primary`，仅图标/圆点使用与 `label-primary` 混合后的高对比状态墨色；未选中的开关/单选边界明显增强。
- **M5**：区分“路径已编辑未应用 / 保存中 / 已应用已保存”；未应用路径不再显示旧文件的“文件就绪”状态；长操作/保存不再靠乐观状态伪称完成。
- **M6**：`unknown` 权限状态不再显示绿色成功，提供可测试验证的中性提示；测试失败也刷新 runtime，顶部状态与错误提示一致。
- 其他：补全错误码本地化映射、错误不直接展示 Host 中文消息给英文界面；试听反馈就近显示在音效卡片；增加停止试听按钮与到时清理；测试期间锁定控件，保存/试听/测试的反馈与加载状态一致；补充 `.is-disabled` 视觉与 ARIA 关联。

复审最终确认：**N1、N2 均已闭合，且未发现新的阻断问题；M2/M3/M4/M6 和 M1/M1b/M5 的主要问题均已实质修复。** 对 N1 的失败侧效应又做了收尾：只在音量保存成功后对遗留的新草稿重排；若 `/config`（以及可能的状态回读）失败，则把自动保存暂停，页脚显示“音量尚未保存，可重新调整或试听以重试”，避免离线时 450 ms 无限重试/错误提示闪烁；用户再次拖动或点击试听/测试会显式重试。UI 状态修复通过语法、打包检查与两轮静态审查；没有实机点击自动化，因此不声称视觉或交互终点已由截图验证。

## 6. 未解决问题与说明

1. **没有实机界面截图**：Computer Use 对 `DeepSeek Harness` 的 app 访问请求超时（工具错误 `APP_ACCESS_TIMED_OUT`），按规则未绕过/未以伪造 HTML 截图替代。若需要截图，请在授信后的会话中打开左侧栏 `DSH Notification` 后由 Computer Use 截图，或由用户手动截图。
2. **未实机观测确认卡片→Toast、最小化窗口、Windows 权限关闭开关、完整 DSH 退出重启**：对应实现、事件契约、单元/集成/原生组件验证充分；这四项的端到端实机状态未宣称通过，后续可在不改变用户策略/不中断会话的独立验收环境补齐。
3. **声学测量未做**：音量/静音以 Windows API 标志和 `MediaPlayer.Volume` 回读验证，未用录音设备测量实际响度。
4. **GitHub 发布**：本机无 `gh` 命令（PATH 与常见安装路径均未发现），因此 GitHub CLI 未登录/不可用；本地 Git 初始化和提交保留可直接发布状态，不伪造远程或上传成功。详见最终交付信息。

## 7. 版本与资源指纹

- 插件版本：`1.0.0`；许可证：代码与通用铃铛 MIT，角色美术素材另行保留（见 `LICENSE`）。
- 角色原图：`assets/notification-fish.png`，1254×1254，RGBA，SHA-256 `b9118623808e62cde81ecd52fcb1b4156ef9b892a731c70433c66cc6098875c6`。
- 可安装包：`dist/dsh-notification-1.0.0.tgz`，30 个文件（正式 `npm run build` 与 `test/pack-check.mjs` 验证）。为避免文件内容与压缩包哈希自引用，校验值与大小记录在未提交的 `dist/SHA256SUMS.txt`、`dist/build-manifest.json` 及最终交付信息中。

## 8. 正式打包与第三方安装验证（2026-12-23）

### 8.1 正式构建

`package.json` 无 `dependencies` / `devDependencies` / `peerDependencies`；新增 `scripts.build = "node tools/build.mjs"`。Host 为原生 ESM，`client.js` 为已构建的 DSH Client 模块（`window.__ModuleLoader__.load`），不引入打包器、转译器或全局依赖。正式构建 `npm run build` 实际通过 **12 个验证组**：

1. `package.json` 元数据与 `engines.dsh ^0.3.0-rc.4`、exports、`dsh.bundle.patch`、`dsh.client` 与无运行时依赖；
2. 30 个源码/运行时/文档/资源文件齐全；
3. 12 个运行时/构建 JS 模块通过 `node --check`；
4. 动态导入 Host `index.js` 验证 `apply` / `inject:['webServer']`；验证配置三模式、WAV/MP3 识别与 `/state /config /preview /preview/stop /test` 音效接口；
5. 预构建 Client 在独立 VM 加载器中成功注册模块并返回 `inject:['locale','slots']`，包含 `sidebar.panellist`、`main`、`plugins.row.config`；
6. `cordis.patch.yml` 静态单行插入；
7. 角色原图 SHA-256 不变，256/128/64 RGBA 副本正确，原创铃铛为 RGBA，`./icon` ≤ 256 KiB；
8. 英/中 locale 元数据；
9. Windows PowerShell 5.1 语法解析两个 helper 脚本；
10. `test/pack-check.mjs` 隐私与 dry-run 清单检查；
11. `npm pack --ignore-scripts --json` 生成 `dist/dsh-notification-1.0.0.tgz`，校验运行时文件齐全且没有 `node_modules`、测试夹具、音频、密钥、临时文件或绝对归档路径；
12. 解包到隔离临时目录后对包内 Host/Client 做语法检查并确认无 `test/`、`node_modules/`，角色原图在包内。构建结束自动删除解包临时目录。

`dist/` 另有 `SHA256SUMS.txt` 与 `build-manifest.json`。最终包哈希/大小见最终交付信息（不在包内自引用）。旧的 `release/` 已移除。

### 8.2 验证 A：本地目录重新安装

先用插件管理器 Remove bundle（结果 `stage:"remove", changed:true, application:"applied"`，pnpm 依赖移除）；确认 worker 停止、sidebar 占用者消失。随后执行：

```text
plugin_manager install_bundle target = I:\LIFECRAFT\plugin\DSH-Notification
→ stage:"enable", target:"dsh-notification", enabled:true, changed:true, application:"applied",
  bundle:"dsh-notification", version:"1.0.0", warnings:[]
```

核对：

- profile 依赖为 `link:I:/LIFECRAFT/plugin/DSH-Notification`，`node_modules/dsh-notification` 为指向项目目录的 Junction；
- 新常驻 worker PID **16420**，命令行脚本和 `IconUri` 路径均在项目源码目录；
- 实时 `cordis_inspect` 确认 `main`（key `dsh-notification`）与 `sidebar.panellist`（id `dsh-notification`, order 40）占用者 `active:true`；此前 `plugins.row.config` 也保持活跃。
- 结束验证轮次后，诊断记录从 6 条增至 **7 条**，第 7 条为：

  ```json
  {"time":1797993820811,"kind":"turn","ok":true,"toast":"shown","reason":null,"soundMode":"default","soundPlayed":false,"fallback":false,"fallbackReason":null}
  ```

  换算本地时间 `2026-12-23 10:43:40.811`；Windows 通知平台 `LastNotificationAddedTime` 换算为 `2026-12-23 10:43:40.818`，worker 仍为 PID 16420。**本地目录安装加载、侧栏/主面板入口、原生通知与图标资源来源验证通过。**

### 8.3 验证 B：Tarball 独立安装

安装目标：`I:\LIFECRAFT\plugin\DSH-Notification\dist\dsh-notification-1.0.0.tgz`（构建脚本生成）。使用 DSH Desktop 0.3.0-rc.4 的插件管理器正规流程，不使用 `pnpm add` 手改 profile：

```text
plugin_manager install_bundle target = I:\...\dist\dsh-notification-1.0.0.tgz
→ stage:"enable", target:"dsh-notification", enabled:true, changed:true, application:"applied",
  bundle:"dsh-notification", version:"1.0.0", warnings:[]
  pnpm: dependencies + dsh-notification 1.0.0
```

**当前 Desktop profile 的安装来源与副本：**

- `%USERPROFILE%\.dsh\profiles\desktop\package.json` 的依赖从 `link:I:/LIFECRAFT/plugin/DSH-Notification` 变成 `file:I:/LIFECRAFT/plugin/DSH-Notification/dist/dsh-notification-1.0.0.tgz`，bundle 选择包含 `dsh-notification`。
- profile 的 `node_modules/dsh-notification` 是**真实目录副本**（`LinkType` 为空，不再是指向源码目录的 Junction）。`fsutil hardlink list` 显示其 `index.js` 只链接到 pnpm store，而项目源码的 `index.js` 是另一个独立文件；两者字节相同，安装副本中无 `test/`、`tools/`，`client.js` SHA-256 与同版本打包源码一致。
- 安装后实时 `cordis_inspect` 的 `sidebar.panellist`、`main` 占用者仍为 `active:true`（`dsh-notification`）；`plugins.row.config` 仍在注册表内。
- 说明（DSH 0.3.0-rc.4 的 HMR 行为）：当前已经运行中的 Desktop Host 从 link 安装切换到相同内容 tarball 后，`import.meta.url` 解析的旧项目路径模块被保留在 HMR 模块缓存中，当前进程的新 worker PID 3600 命令行仍指向源码目录的 helper；但 profile 中的依赖/文件和后续启动路径已是 tarball 副本。为避免把缓存行为误当作独立安装，另起**全新的隔离 DSH_HOME/profile 进程**进行了下述验证。

**全新隔离 profile 的独立加载、资源、音效接口与真实通知：**

1. 设置全新的 `DSH_HOME=I:\LIFECRAFT\data\dsh-notification\test-tmp\fresh-dsh-home`（不接触当前 Desktop profile 的模块缓存与配置），使用安装自带的 pnpm shim（仅用于测试），执行 DSH CLI：`dsh plugin --profile web add I:\...\dist\dsh-notification-1.0.0.tgz`。
   - 退出码 0；fresh profile `dependencies["dsh-notification"] = "file:I:/.../dsh-notification-1.0.0.tgz"`，`dsh.profile.bundles` 包含 `dsh-notification`。
   - 安装副本位于 `...fresh-dsh-home\profiles\web\node_modules\dsh-notification`，是真实目录（非 Junction），无 `test/`。
2. 启动这个隔离 profile 的全新 DSH Web Host（绑定 `127.0.0.1` 随机端口、`--no-open`，与当前会话 Desktop Host 分离）。启动后观察到新常驻 worker **PID 28572**：

   ```text
   ...\fresh-dsh-home\profiles\web\node_modules\dsh-notification\scripts\notification-worker.ps1
   -IconPath ...\fresh-dsh-home\profiles\web\node_modules\dsh-notification\assets\notification-fish-256.png
   ```

   脚本与图标均来自 tarball 安装副本，证明全新 Host 直接运行 `.tgz` 包而不依赖项目源码。
3. 通过该隔离 Web Host 的真实 HTTP 入口与 DSH 认证校验插件 API（使用其临时测试 token 仅在本机脚本内建立会话，未打印或保存 token）：

   ```json
   {
     "ok": true,
     "version": "1.0.0",
     "worker": "ready",
     "permission": "enabled",
     "iconBytes": 96060,
     "iconSha256Matches": true,
     "preview": { "ok": true, "format": "wav", "volume": 31, "durationMs": 450 },
     "testEntry": {
       "kind": "test", "ok": true, "toast": "shown", "soundMode": "custom",
       "soundPlayed": true, "fallback": false
     },
     "resetDefault": true
   }
   ```

   - `GET /api/dsh-notification/state` 确认 Host 为 1.0.0、worker ready、系统通知 Enabled。
   - `GET /api/dsh-notification/assets/notification-fish-256.png` 返回 96,060 字节 PNG，SHA-256 与包内/项目角色图标一致。
   - 用自生成的 0.45 秒正弦 WAV（位于临时目录、未进入包或仓库）调用 `POST /config` 切换到 custom（音量 31），`POST /preview` 成功返回 `format:"wav", volume:31, durationMs:450`，`POST /preview/stop` 成功；`POST /test` 产生一条真实测试 Toast 且 `soundPlayed:true`，随后 `POST /config` 恢复默认设置。
   - 这条通知写入共享诊断文件成为第 8 条（本地时间 2026-12-23 10:48:09.965）：`{"kind":"test","ok":true,"toast":"shown","soundMode":"custom","soundPlayed":true,"fallback":false,...}`。它由隔离 profile 的安装副本发出，是 **tarball 独立安装的自定义音效与通知端到端证据**。
4. 验证完毕已终止隔离测试 Web 实例及其 worker（仅终止自己启动的测试进程），并清理隔离 `DSH_HOME`、测试 WAV、测试日志与 pnpm 临时 store；当前 Desktop profile 保留正规安装的 tarball 副本。

**B 结论：** DSH 0.3.0-rc.4 的插件管理器支持以 `.tgz` 作为安装目标；全新 profile/进程实际从安装副本加载 Host、启动角色图标 worker、提供受认证的配置/试听/测试接口并发送自定义音效通知。当前运行中的 Desktop 进程因 HMR 保留 link 时代模块 URL，下次重启 DSH 即按 profile 中的 tarball 副本加载（隔离进程已先行证明该路径有效）。

最终在报告/README 等文档更新后重建的 tarball，其 22 个运行时文件（Host/Client、patch、package.json、src、scripts、assets、locale）已再次逐文件比对 B 步骤中独立安装并实测的副本：SHA-256 全部一致、差异 0；仅说明类 Markdown 文档不同，不影响验证结论。最终压缩包的完整 SHA-256 与字节数记录在未提交的 `dist/SHA256SUMS.txt`、`dist/build-manifest.json` 与最终交付信息中。

## 9. v1.1.0 兼容性升级与 DSH 0.4.0-rc.2 实测（2027-01-01）

### 9.1 版本、故障原因与修改

- 运行中 DSH：`cordis_inspect Runtime.getVersion` → **`0.4.0-rc.2`**；桌面程序版本资源同为 `0.4.0-rc.2`（Electron Node 24.22.3，Windows PowerShell 5.1）。
- 旧版 `dsh-notification@1.0.0` 的 `engines.dsh` 为 `^0.3.0-rc.4`。DSH 0.4 使用安装的 `semver` 以 `{ includePrerelease: true }` 匹配，`^0.3.0-rc.4` 不接受 `0.4.0-rc.2`，因此旧版在 0.4 上被拒绝，而不是通知代码自身抛错。安装前实时检查也未见本插件的 worker 或侧栏占用者。
- v1.1.0 将版本和范围更新为：

  ```text
  version: 1.1.0
  engines.dsh: >=0.3.0-rc.4 <1.0.0-0
  engines.node: >=22.19.0
  ```

  同步更新 `src/constants.js`、`tools/build.mjs`、`test/pack-check.mjs`、`test/http-api.test.mjs` 与构建/测试期望；无运行时 npm 依赖，未改设置格式、事件适配器或 Windows 辅助组件。

### 9.2 兼容范围与 API 审计

使用 DSH 0.4.0-rc.2 自带的 `semver@7.8.6` 和 DSH 相同的 `includePrerelease: true` 语义验证：

| 版本 | 新范围结果 |
| --- | --- |
| `0.3.0-rc.4`、`0.3.0`、`0.3.9` | 接受 |
| `0.4.0-alpha.1`、`0.4.0-rc.2`、`0.4.0`、`0.4.9` | 接受 |
| `0.5.0-alpha.1`、`0.5.0`、`0.9.9`（含预发布样例） | 接受 |
| `1.0.0-alpha.1`、`1.0.0`、`2.0.0` | 拒绝（不声明未验证的大版本） |

实时 `cordis_inspect`（DSH 0.4.0-rc.2）核对结果：

- `session/event`：仍为 post-commit emit；`turn/end` 的 `SessionEventMap` 与 `TurnEndReasonMap` 形状不变，仍包含 `completed / aborted / blocked / error / max-tokens / interrupted / forked`。
- `approval/request` 与 `user-questions/request`：仍为 waterfall，参数与 `next()` 委派契约不变；插件继续只观察并原样委托。
- `webServer`：`register(route: WebRoute | WebResourceRoute): () => void` 仍存在，`WebRouteKind` 仍包含 `exact` 与 `prefix`。
- Client 槽位：安装后实时 `Slots.listSubTree` 显示 `sidebar.panellist`、`main` 和 `plugins.row.config` 中 `dsh-notification` 占用者均为 `active: true`（主面板 key 为 `dsh-notification`，配置 key 为 `dsh-notification#dsh-notification`）。
- 已读安装内升级指南索引 `v0.3.0-rc.4` 至 `v0.4.0-rc.2` 的摘要并逐项对照。Cordis `ctx.on()` 第三参迁移为 `EventOptions` 对象（0.4.0-alpha.1）是唯一直接涉及本插件调用面的条目；插件早已使用 `{ prepend: true, global: true }`，无需改动。其余 timer、Agent 创建、LLM map 类型、workspace files、输入触发、会话宽度、文件权限等条目不触及本插件使用的事件、槽位、Web 路由或数据。

### 9.3 自动化与构建

- `node --test test/*.test.mjs`：**20 / 20 通过**，0 失败。
- Electron Node 模式运行 `test/cordis.integration.mjs`：退出码 0，输出：

  ```text
  COMPAT manifest dsh-notification@1.1.0: DSH 0.4.0-rc.2 satisfies >=0.3.0-rc.4 <1.0.0-0
  PASS real Cordis integration: prepend order, waterfall delegation, dedupe, durable event, fiber disposal
  ```

  本轮在集成脚本中新增了从安装的 `dsh-app-boot` 加载 `semver`、读取当前 DSH 版本并核对接受/拒绝样例的断言。
- `npm run build`：**通过 12 个验证组**（元数据、源码/文档/资源、ESM 语法、Host 入口与音效接口、预构建 Client、patch、角色/铃铛 PNG、locale、PowerShell helper、隐私与 dry-run 清单、`npm pack`、解包烟测）。
- 文档定稿后重建的最终 tarball 为 `dist/dsh-notification-1.1.0.tgz`，清单 **31 个文件**；准确大小与 SHA-256 以未提交的 `dist/SHA256SUMS.txt` 和 `dist/build-manifest.json` 为准。最终包的运行时文件（Host/Client、package/patch/src/scripts/assets/locale）与本轮安装实测所用的 1.1.0 副本逐文件比对，SHA-256 无差异。
- `test/native.integration.mjs` 本轮未单独重跑；v1.1.0 未修改原生 helper/播放器代码，且下面 9.4 的真实轮次已重新走过安装副本的 WinRT worker、自定义音效与系统投递路径。v1.0.0 的原生层详细结果仍见第 3–6 节，不把它记作本轮重新执行。

### 9.4 在 DSH 0.4.0-rc.2 上的实际安装与通知

通过 `plugin_manager install_bundle` 安装绝对路径 `I:\LIFECRAFT\plugin\DSH-Notification\dist\dsh-notification-1.1.0.tgz`：

```text
stage:"enable", target:"dsh-notification", enabled:true, changed:true,
application:"applied", bundle:"dsh-notification", version:"1.1.0", warnings:[]
pnpm: - dsh-notification 1.0.0 → + dsh-notification 1.1.0
```

- Desktop profile 依赖为 `file:I:/LIFECRAFT/plugin/DSH-Notification/dist/dsh-notification-1.1.0.tgz`，bundle 选中且启用。
- profile 的 `node_modules/dsh-notification` 为**真实目录副本**（`LinkType` 为空，不是 Junction）；其中的 `package.json` 为 `1.1.0`、`engines.dsh` 为新范围，且不含 `test/`。
- 新 worker **PID 3612**（创建时间 2027-01-01 19:14:14）的命令行明确执行 profile 安装副本的 `scripts/notification-worker.ps1`，图标也指向安装副本的 `assets/notification-fish-256.png`，不再指向源码目录。
- `main`、`sidebar.panellist`、`plugins.row.config` 的 `dsh-notification` 占用者均活跃；DSH 未再以 `incompatible-version` 拒绝插件。
- 用户原有设置与诊断未被覆盖：`settings.json` 修改时间仍为 2026-12-25 16:47:41.459，启用/完成/确认开关、`custom` 音效、音量 100、角色图标等值保持；`diagnostics.jsonl` 安装前为 27 条。
- **真实轮次验证**：当前轮结束后，诊断从 27 条增至 **28** 条，新记录为：

  ```json
  {"time":1798802111515,"kind":"turn","ok":true,"toast":"shown","reason":null,"soundMode":"custom","soundPlayed":true,"fallback":false,"fallbackReason":null}
  ```

  诊断时间换算为 **2027-01-01 19:15:11.515 +08:00**。Windows `Microsoft-Windows-PushNotification-Platform/Operational` 同时记录同一秒将 Toast（tracking id 6704）投递到会话 1 的 `DSH.Notification`，与自定义音效播放成功一致。该记录来自真实 `turn/end.completed` 事件，不是显式测试按钮或模拟事件。

**v1.1.0 结论：** 升级后的声明范围解决了 0.4.0-rc.2 的加载阻塞；实时 API 核对、升级指南审计、单元测试、真实 Cordis 集成、正式构建、当前 Desktop 安装及真实轮次通知均通过。旧设置与音效引用无需迁移。

**保留的验证边界：** 本版本没有新增实机截图、最小化屏幕状态或真实桌面审批卡片的端到端画面验证；这些仍是 v1.0.0 报告所列限制。兼容范围中的 0.4.x / 0.5.x / … / 0.9.x 是依据 semver 与当前 API 稳定性声明允许加载，**不等于每个未来版本都实际运行过**；未来 DSH 升级后仍应重新核对并回归。

### 9.5 GitHub 发布与附件上传结果

- 仓库 `https://github.com/EmeryMerritt/DSH-Notification` 为公开仓库；v1.1.0 运行时/兼容更新提交为 `5efc154c5808ded3c92e5cc9ddb8d0e5449a0d37`，固定提交安装指向该 SHA。`main` 与 annotated tag `v1.1.0` 均已推送到 `origin`；tag 剥离后的提交为 `f0781a704035ba268188d3499206153a7585182a`。
- GitHub Release **v1.1.0 已创建并公开**：<https://github.com/EmeryMerritt/DSH-Notification/releases/tag/v1.1.0>（release id `506396834`，非 draft、非 prerelease）。
- **二进制附件未上传成功**：本机网络的 `uploads.github.com` 经本地代理返回 502，PowerShell 上传、curl 重试与走 `api.github.com` 的尝试均未生成资产；查询 Release 的 `assets` 为空。未把上传失败说成成功，也未提供不存在的附件下载地址。最终 `dist/dsh-notification-1.1.0.tgz` 仍是完整的本地产物，准确大小与 SHA-256 见 `dist/SHA256SUMS.txt` 与 `dist/build-manifest.json`；使用固定提交安装或本地构建均不依赖该附件。
