# DSH Notification v1.0.0 测试报告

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
PASS pack check: dsh-notification@1.0.0, 29 packed files, no audio/personal paths/runtime data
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
| 1 | DSH 正常完成一轮，是否出现通知 | **通过（运行记录/平台级）** | 真实 Host 诊断两条 `turn/toast:"shown"`，Windows 平台时间更新；未截图 Toast 像素。 |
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
- 可安装包：`release/dsh-notification-1.0.0.tgz`，29 个文件（打包清单由 `test/pack-check.mjs` 验证）。为避免文件内容与压缩包哈希自引用，校验值与大小仅记录在未提交的 `release/SHA256SUMS.txt` 及最终交付信息中。
