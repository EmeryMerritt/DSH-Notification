# DSH Notification 开发说明

> 第 1–7 节保留 v1.0.0 的原始架构与 2026-12-22 开发基线；**v1.1.0 对 DSH 0.4.0-rc.2 的兼容升级、兼容策略和当前发布流程见第 8–9 节**。历史基线中的版本号不代表当前 `engines.dsh`。

## 1. 基线与环境核实（2026-12-22，v1.0.0 初始基线）

| 项目 | 实际检查结果 |
| --- | --- |
| 运行中的 DSH | `cordis_inspect Runtime.getVersion` → `0.3.0-rc.4` |
| 安装包 | `D:\deepseek\resources\app.asar\dsh\node_modules\@deepseek-ai\dsh\package.json`，版本 `0.3.0-rc.4` |
| 桌面运行时 | `D:\deepseek\DeepSeek Harness.exe`，Electron `44.11.5`，Node `24.22.3`；Host 是私有 Node-mode 子进程 `@deepseek-ai/dsh-desktop-host` |
| 开发工作区 | `I:\LIFECRAFT`；项目目录 `I:\LIFECRAFT\plugin\DSH-Notification` |
| DSH Profile | `desktop`，实际目录由 `DSH_PROFILE_DIR` 给出；插件由 `install_bundle` 以 junction 链接入 profile |
| 系统 | Windows 10/11（NT 10.0.26300），Windows PowerShell 5.1，WinRT Toast/WPF 可用 |
| 其他已装插件 | 存在 `lifecraft`、`boot-sequence`、`dsh-design-leapavid`、`universitymate-dsh-plugin` 等；本插件只调用公开扩展点，不读取或修改它们的文件/配置 |

初始检查确认：DSH 0.3.0-rc.4 的插件是 bundle：`package.json` 声明 `dsh.bundle.patch` 和（可选）`dsh.client`，patch 插入独立行。设置持久化在官方指南中推荐 `configEditor` 或插件自有受支持数据位置；本插件选择独立 JSON 文件，避免触碰 profile 的 `cordis.patch.yml`。

## 2. 真实 API 验证与事件映射

详细证据见 [docs/API_VERIFICATION.md](docs/API_VERIFICATION.md)。核心结论：

1. **完成事件**：Host `ctx.on('session/event', fn, { global: true })`。公开事件契约中 `session/event` 是 post-commit emit 事件，参数 `(session, event)`；`SessionEventMap['turn/end']` 为 `{ turn: number; reason: TurnEndReason }`，`TurnEndReasonMap` 含 `completed / aborted / blocked / error / max-tokens / interrupted / forked`。插件只在 `reason.kind === 'completed'` 时通知。同一会话记录已通知的最大 turn，重复或更旧的 `turn/end` 被忽略。`session.header.origin === 'subagent'` 不通知。
2. **工具授权等待**：`approval/request` 是真实 waterfall，签名 `(req: ApprovalRequestEvent, next) => Promise<ApprovalOutcome>`。官方桌面 UI（`@deepseek-ai/dsh-client-ui-approval`）就在这个 waterfall 里渲染授权卡片并等待用户。本插件用 `ctx.on('approval/request', handler, { prepend: true, global: true })` 注册**只观察不认领**的监听器：先入队通知，再严格调用一次 `next()` 把决定权交还原有 UI/应答者。观察器内部任何异常都被隔离，不会阻断确认流程。
3. **真实用户输入/确认卡片等待**：`user-questions/request` 是另一条真实 waterfall，覆盖 `ask_user_question`、计划审阅和 CUA/授权意图卡片。同样以 `prepend` + `global` 观察，只调用一次 `next()`，不返回答案、不消耗请求。`approval/request` 和 `user-questions/request` 带相同 `callId` 时按调用去重；无 `callId` 时使用 1.5 秒的短键去重，避免把两个独立的用户提示合并掉。
4. **不做什么**：不解析 `assistant/message` 的文本，不监听流式文本里的问号，不轮询 `agent/status`，不往会话日志追加自定义事件，不修改 DSH 核心、其他插件或 profile patch。
5. **为什么不直接使用 Electron `Notification`**：动态插件跑在 DSH Host 的 Node-mode 子进程中，应用没有向插件公开 Electron 的 `Notification` 服务；`require('electron')` 在动态插件模块解析下不可用。Electron 主进程只为自己的一次强制更新通知使用 `Notification`。因此采用受支持的系统原生化：Windows 运行时 `Windows.UI.Notifications` + 常驻 Windows PowerShell WinRT 辅助进程。它独立于 DSH 主线程，也不会因通知异常拖垮 DSH。

### 优先级与去重

- `NotificationManager` 使用内存优先队列：`confirm = 30`、`test = 20`、`turn = 10`。
- 若确认在完成通知仍处于 `preparing`（等待音频解码器打开）时到达，确认会触发 `AbortController` 抢占：完成项不显示、关闭刚启动的完成音效，重新排队；确认先显示，随后补发完成通知。
- 同一轮次在 `event-listener.js` 中按会话单调去重，另由管理器按 `dedupeKey` 做 8 秒重复保护；Toast 的 `Tag` 为 key 的 16 位 SHA-1，Windows 层也能折叠相同标签的通知。
- 总开关或对应事件开关关闭时，不产生事件通知；显式测试任务绕过这些开关，便于检查配置。

## 3. 目录结构

```text
DSH-Notification/
├─ index.js                         # Host apply：装配、注册 webServer、生命周期清理
├─ client.js                        # 浏览器模块：侧栏入口 + 主面板 + 插件行配置页
├─ cordis.patch.yml                 # 只插入 dsh-notification 一行
├─ package.json                     # bundle 声明、导出、files、engines、脚本
├─ src/
│  ├─ constants.js                  # 文案、优先级、AUMID、路由
│  ├─ config.js                     # 配置白名单、默认值、校验、字段级恢复
│  └─ host/
│     ├─ event-listener.js          # session/event + 两个 waterfall 观察器
│     ├─ notification-manager.js    # 优先级队列、音效决策、回退、诊断
│     ├─ notification-worker.js     # 常驻 PowerShell/WinRT 进程的 Node 管理端
│     ├─ audio-manager.js           # 路径校验、WAV/MP3 文件头检查、WPF 播放管理
│     ├─ settings-manager.js        # 原子持久化、并发队列、损坏恢复
│     ├─ http-api.js                # 受 DSH webServer 认证保护的 JSON/资源接口
│     └─ paths.js                   # I 盘优先、可移植回退
├─ scripts/
│  ├─ notification-worker.ps1       # WinRT Toast + 每用户 AUMID 注册（ASCII 源）
│  └─ audio-player.ps1              # WPF MediaPlayer（ASCII 源，参数传 Unicode 路径）
├─ assets/
│  ├─ notification-fish.png         # 用户提供的 1254×1254 RGBA 原图（SHA-256 记录在测试报告）
│  ├─ notification-fish-256.png     # DSH ./icon 导出和 Toast 大图标
│  ├─ notification-fish-128.png     # 设置页品牌头像
│  ├─ notification-fish-64.png      # 侧栏入口图标
│  └─ notification-bell-256.png     # 关闭“角色图标”时的通用铃铛（原创几何绘制）
├─ locale/en.json, zh.json          # 插件管理器显示标题/描述
├─ docs/API_VERIFICATION.md         # 源码行号 + 实时 cordis_inspect 证据
├─ tools/build-assets.py            # 仅开发时重建图标副本（Pillow）
└─ test/                            # 单元测试、真实 Windows 集成、打包检查
```

## 4. 模块设计

### Host 生命周期（`index.js`）

- 声明 `export const inject = ['webServer']`；应用入口为 `apply(ctx)`。
- 装配 `SettingsManager → AudioManager / NotificationWorker → NotificationManager → HttpApi`。
- `ctx.effect(() => attachEventListeners(...))` 把监听器绑定到插件 fiber；禁用/卸载/重载时自动释放。
- `ctx.effect(() => ctx.webServer.register({ kind: 'prefix', path: '/api/dsh-notification', handler }))` 注册路由；卸载自动撤销。
- `ctx.effect(() => () => { manager.dispose(); audio.dispose(); worker.dispose(); })` 清理常驻辅助进程、待处理队列和音频子进程。
- `notificationManager.start()` 在后台预热 WinRT worker；启动失败只记代码日志，不阻塞插件激活或 DSH。

### 设置（`config.js` / `settings-manager.js`）

白名单字段：

```json
{
  "enabled": true,
  "notifyTurn": true,
  "notifyConfirm": true,
  "soundMode": "default",
  "audioPath": "",
  "volume": 70,
  "showIcon": true,
  "useCharacterIcon": true
}
```

- 写入按 Promise 队列串行；同一时刻只有一个原子写入，合并后最终值等于提交顺序的最后一次变更。
- 每份文件是 `{ schemaVersion: 1, ...config }`；临时文件写完后重命名，失败最多重试 3 次（EPERM/EBUSY/EACCES）。
- 写入失败返回 `STORAGE_WRITE_FAILED` 且内存保持旧值，UI 重新读取宿主状态并以错误横幅显示。
- JSON 损坏：原文件改名为 `.corrupt-<timestamp>.bak`，内存恢复默认并标记 `recovered`。字段级无效值只回退对应字段并列入 `issues`。
- 路径不存在的自定义音频**仍可保存为引用**，下次通知/测试时由运行时判定并回退默认音；面板以 `effectiveSound` 与 `fallbackToDefault` 明确显示，不伪称正在使用自定义音。

### 事件适配（`event-listener.js`）

- 三个 `ctx.on` 注册都 `global: true`；两个 waterfall 额外 `prepend: true`，确保在 UI 认领并等待前看到请求。
- `onApprovalRequest(req, next)` 与 `onUserQuestion(request, next)` 的 finally 语义是始终 `return next()`；只读 `callId`、`toolName`、`agent.id` 等路由字段，不读取文案内容作为判断依据（用户问题仅以 `questions[].id`/`intent.callId` 做去重键）。
- 请求去重仅在 `enabled && notifyConfirm` 时登记；关闭确认通知不会污染去重表。
- `session/event` 观察器即使内部失败也被 `try/catch` 包裹，不污染已提交日志。

### 通知管理（`notification-manager.js`）

1. 读取设置；非测试任务检查总开关与对应事件开关。
2. 依设置决定 `actualSound`：
   - `custom`：先用 `validateAudioReference` 检查路径、扩展名、存在性、文件类型与文件头；无效 → 回退 `default`。
   - 有效：`AudioManager.play(path, volume, { signal })` 等到播放器报告 `opened`；失败 → 回退 `default` 并关闭播放器。
   - `mute` / `default` 不启动音频子进程。
3. `silent = actualSound !== 'default'`。Toast 文本固定来自 `src/constants.js`。
4. `showIcon` 为真时按 `useCharacterIcon` 选择角色或通用铃铛 PNG，否则传空图标路径。
5. 调用 `NotificationWorker.notify()`；返回结果转为最小诊断字段，不抛出到 DSH。

### Windows Toast worker（`notification-worker.js` + `scripts/notification-worker.ps1`）

- Node 端通过 `child_process.spawn` 启动一个隐藏的 `powershell.exe -NoLogo -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File scripts/notification-worker.ps1 ...`，使用 stdin/stdout 行长 JSON 协议。
- PowerShell 端启动时仅初始化一次：加载 WinRT 类型、创建/更新当前用户 `AppUserModelId\DSH.Notification`（DisplayName、IconUri 等）、创建并缓存 `ToastNotifier`，然后发出 `{"type":"ready","setting":"Enabled",...}`。
- `notify`：检查 `$notifier.Setting`；已知 `Disabled*` 返回 `SYSTEM_NOTIFICATIONS_DISABLED`；否则构造 `ToastGeneric` XML：
  - 标题/正文经 `SecurityElement.Escape` 转义；
  - `showIcon` 时添加 `<image placement="appLogoOverride" hint-crop="none" src="file:///..."/>`；
  - 仅默认音时省略 `<audio>`，由系统播放默认音；
  - 自定义音或静音时添加 `<audio silent="true"/>`，自定义音由独立播放器负责；
  - 设置 16 位 Tag 与 `Group = "dsh-notification"`，让系统层也能去重。
- 命令与响应带自增 `id`；Node 端超时 6 秒（状态查询 2.5 秒）。worker 崩溃/超时后，下一次调用才尝试重启，每分钟最多 4 次启动，防止 fork 风暴；失败返回结构化错误码。
- PowerShell 辅助脚本只含 ASCII 源码，避免 Windows PowerShell 5.1 对无 BOM UTF-8 的解析差异；中文标题/正文通过 UTF-8 JSON 从 Node 传入，stdout 也明确设为无 BOM UTF-8。

### 音频（`audio-manager.js` + `scripts/audio-player.ps1`）

- 验证：
  - 必须为绝对路径、无控制字符、长度 ≤ 4096；
  - 扩展名只接受 `.wav`、`.mp3`；
  - `stat` 必须是普通文件；读取最多 16 KiB 头部；WAV 校验 `RIFF....WAVE`，MP3 校验 `ID3` 或有效 MPEG 帧同步。
- 播放：每次调用先 `stop()` 当前子进程，再启动隐藏的 `powershell.exe -NoLogo -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File scripts/audio-player.ps1 -Path <路径> -Volume <0..100>`。
- 音频脚本加载 `PresentationCore`，使用 `System.Windows.Media.MediaPlayer`；`MediaOpened` 发出 `opened`（带格式、音量读回、时长），随后持续用 `DispatcherFrame`泵消息直至 `MediaEnded`；失败/超时发出 `error` 并以非零退出。Node 端 3.5 秒启动超时；默认最长 4 小时硬上限。
- 路径通过进程参数传递，不经过 `cmd.exe` 或字符串拼接命令；可处理空格、中文等 Unicode 路径。只引用和读取源文件，不复制、不修改、不上传。
- `MediaPlayer.Volume = 音量 / 100.0`，Node 端断言读回值。设置/路径/音量变更时 API 会调用 `audio.stop()`，旧试听停止；下一次播放在新配置下开始。

### 设置界面（`client.js`）

- 使用 DSH 的动态 Client 模块格式：`window.__ModuleLoader__.load({ id: 'dsh-notification', factory(require) {...} })`；只 `require('react')`，不加载任何 Harness Client UI 内部模块，不引入 UI 框架或外部 CSS 资源。
- 仅使用 `--dsw-alias-*` 主题 token 着色（背景/表面/边框/文字/品牌/成功/警告/错误），通过 `color-mix` 派生浅色强调背景，自动适配明暗主题；字号/圆角/间距为局部像素值。
- 注册：
  - `sidebar.panellist`：`id: dsh-notification`, `order: 40`, 图标为 `/api/dsh-notification/assets/notification-fish-64.png`（加载失败回退内联铃铛 SVG）；
  - `main`：`key: dsh-notification` → 完整设置面板；
  - `plugins.row.config`：`key: dsh-notification#dsh-notification` → `RowConfigView`；`view === 'summary'` 返回一行内联说明，`view === 'page'` 才挂载设置面板，避免被 DSH 在 `<p>` 内渲染时产生嵌套/重复请求。
- 控件不依赖外部图标库：内联 SVG（`currentColor`）、原生 `role="switch"` 按钮（`aria-checked`）、原生 radio 输入（视觉为三张选项卡）、原生 range 滑块、表单标签与 `aria-describedby`。状态提示使用 `role=status`，错误使用 `role=alert`。
- 与 Host 通信使用 `fetch('/api/dsh-notification/...')`，POST 携带 `content-type: application/json` 与 `x-dsh-notification: 1`，依赖 DSH 同源认证、`cache: 'no-store'`。
- 保存队列在客户端串行化；滑块有 450 ms 防抖并带草稿 revision：旧回包不会覆盖用户期间继续输入的新草稿；一笔音量保存进行中再次拖动时，该笔结束（且无后续 volume 补丁）会用 `volumeScheduleTick` 重新安排最新草稿。若保存失败，则暂停自动重试，等待用户再次拖动或点击试听/测试显式重试。试听/测试前会取消防抖并 flush 待保存音量；所有 `/preview/stop` 串行化，新试听/测试等待停止链，`previewGen` 代次防止旧 stop 清除新结果。测试期间锁定表单。
- 客户端区分“路径草稿”和“已保存配置”：路径未点击应用时显示“已编辑，尚未应用”，不显示旧文件的“文件就绪”；页脚仅显示真实保存/未应用状态。权限 `unknown` 使用中性“待确认”状态，测试失败也刷新 runtime。
- CSS 用页级容器查询 `@container dshn` 与 `auto-fit minmax(180px,1fr)` 适配 DSH 右侧栏展开时的窄中心列。`plugins.row.config` 页面以 `embedded` 模式渲染：不重复宿主已有的图标/标题/面包屑与全页滚动，只保留紧凑品牌状态条。
- 语言：为 `en/zh/zh-CN/zh-Hans` 注册字典；`useTranslation` 订阅 `ctx.locale` 并在对话激活语言上使用 `ctx.locale.bind('dsh-notification')`，缺键时回退到内置字典。侧栏标签保持产品名 `DSH Notification`。

## 5. Host HTTP 接口（仅经 DSH 同源认证的 webServer）

前缀：`/api/dsh-notification`；`webServer.register({ kind:'prefix', path, handler })` 默认 `auth: required`，不暴露匿名访问。不设置 CORS 响应头。

| 方法与路径 | 请求 | 成功响应 | 说明 |
| --- | --- | --- | --- |
| `GET /state` | — | `{ ok, version, config, runtime }` | 当前配置 + 生效音效/音频校验/系统权限/worker 状态/最近诊断 |
| `POST /config` | JSON 配置补丁 | `{ ok, saved, version, config, runtime }` | 校验并原子保存；音效相关字段变更会停止当前试听 |
| `POST /preview` | `{ audioPath?, volume? }` | `{ ok, playing, format, durationMs, volume }` | 用草稿引用与当前音量试听；无效路径/解码失败返回 400 + 代码 |
| `POST /preview/stop` | `{}` | `{ ok, stopped: true }` | 停止当前自定义播放器 |
| `POST /test` | `{}` | `{ ok: true, result: { entry } }` 或 `{ ok:false, code, message, result? }` | 显式测试通知；不伪造成功，系统权限关闭时返回失败 |
| `GET/HEAD /assets/notification-fish-256.png` 等 | — | `image/png` | 仅提供 4 个白名单 PNG，不暴露任意文件或用户音频 |

写请求要求 `content-type: application/json`（否则 415）、`x-dsh-notification: 1`（否则 403）；请求体上限 64 KiB（否则 413）。错误统一为 `{ ok:false, code, message }`；500 类错误只记录 `API_ERROR <CODE>`，不记录原始输入或路径。配置更新仅接受白名单字段；未知字段/错误类型/非法枚举返回 `INVALID_CONFIG` 且不改变状态。

状态中的 `runtime` 字段：

```json
{
  "effectiveSound": "default|custom|mute",
  "fallbackToDefault": false,
  "audio": { "valid": true, "reason": null, "format": "mp3", "size": 16718 },
  "notificationSupported": true,
  "notificationPermission": "enabled|disabled|unavailable|unknown|unsupported",
  "notificationSetting": "Enabled",
  "notificationWorker": "idle|starting|ready|unavailable|stopped",
  "workerRegistered": true,
  "lastNotification": { "time": 0, "kind": "turn|confirm|test", "ok": true, "toast": "shown", "reason": null, "soundMode": "default", "soundPlayed": false, "fallback": false, "fallbackReason": null },
  "settingsRecovered": false,
  "settingsIssues": []
}
```

## 6. 安全与隐私

- 不把 token、密码、cookie 写入代码或日志；不使用任何密钥。`diagnostics.jsonl` 只含固定字段。
- API 经 DSH webServer 认证，且不提供任意文件读取：只有 GET 状态、固定图片资源、配置与固定动作。用户音频路径仅由本机 Host 的 `stat/read/open` 读取并作为 argv 交给本地 PowerShell，不通过网络发送。
- 子进程参数数组直接传给 `spawn`，不经过 shell 拼接；HTTP 输入有大小与类型白名单。
- 用户可在插件管理器禁用/卸载插件停止全部监听与辅助进程；设置文件保留在插件数据目录，便于重新启用后恢复。
- 配置文件和诊断在 `I:\LIFECRAFT\data\dsh-notification`（本机）或用户本地数据目录；不提交到 Git。

## 7. 测试与开发命令

```powershell
cd I:\LIFECRAFT\plugin\DSH-Notification
npm run build
node --test test/*.test.mjs
$env:DSH_NOTIFICATION_TEST_ROOT = 'I:\LIFECRAFT\data\dsh-notification\test-tmp'
$env:DSH_NOTIFICATION_TEST_MP3 = 'I:\LIFECRAFT\data\dsh-notification\test-media\tone-test.mp3'
node test/native.integration.mjs
node test/pack-check.mjs
```

- 单元测试不需要 Windows，也不需要真实通知/音频设备；覆盖配置、损坏恢复、事件适配、优先级、回退、API 防护等。
- 可选的 Cordis 运行时集成测试（`test/cordis.integration.mjs`）在 Electron 的 Node 模式下直接导入已安装 DSH 的 `@deepseek-ai/cordis`，验证 `prepend` 顺序、UI 应答者仍得到 `next()`、去重以及 fiber 释放后监听器移除。运行：`$env:ELECTRON_RUN_AS_NODE='1'; & $env:DSH_NODE_EXECUTABLE test/cordis.integration.mjs`。
- 本机原生集成测试会实际发送测试 Toast 并播放自生成的测试音，需要 Windows 桌面和可用的 WinRT/WPF；MP3 夹具通过环境变量指定，仓库不存放音频。`test/native.integration.mjs` 也可在没有 MP3 时跳过多媒体格式验证。
- 真实 DSH 运行验证与限制见 [TEST_REPORT.md](TEST_REPORT.md)。

## 8. 发布

当前发布版本为 **v1.1.0**。v1.0.0 的产物、提交、tag 与 Release 作为历史保留；以后发版沿用以下步骤并替换版本号。

1. 运行单元测试、Cordis 运行时兼容集成、正式构建；若改动 Windows helper/音频层，再运行原生集成测试：

   ```powershell
   node --test test/*.test.mjs
   $env:ELECTRON_RUN_AS_NODE = '1'
   & $env:DSH_NODE_EXECUTABLE test/cordis.integration.mjs
   node test/native.integration.mjs
   npm run build
   ```

   构建脚本会执行清单/入口/预构建 Client/patch/PNG/音频接口/PowerShell helper 验证、`test/pack-check.mjs`、`npm pack` 与解包烟测，必须输出 `BUILD PASS — 12 verification groups`。
2. 确认没有 `*.wav` / `*.mp3` / `data/` / 密钥 / 个人用户名路径进入 `git status`。
3. 正式产物输出到不提交 Git 的 `dist/`：

   ```powershell
   npm run build
   # dist/dsh-notification-1.1.0.tgz
   # dist/SHA256SUMS.txt
   # dist/build-manifest.json
   Copy-Item docs/RELEASE_NOTES_v1.1.0.md dist/RELEASE_NOTES_v1.1.0.md
   ```

   最终压缩包大小与 SHA-256 由 `dist/SHA256SUMS.txt` 记录；更新 README/发布说明后必须重新构建，不把中间构建的哈希当成最终产物。
4. 提交并创建 annotated tag。已有仓库的远程为 `https://github.com/EmeryMerritt/DSH-Notification.git`：

   ```powershell
   git add .
   git commit -m "release: DSH Notification v1.1.0"
   git tag -a v1.1.0 -m "DSH Notification v1.1.0"
   ```

5. 推送到现有 GitHub 仓库；如 `gh auth status` 已认证且需要创建 Release，再上传附件：

   ```powershell
   git push origin main
   git push origin v1.1.0
   gh release create v1.1.0 dist/dsh-notification-1.1.0.tgz --title "DSH Notification v1.1.0" --notes-file docs/RELEASE_NOTES_v1.1.0.md
   ```

   若 `gh` 不存在/未登录，可由已认证维护者通过 GitHub 网页或 API 创建 Release 并上传同一个 `.tgz`；不得伪造 Release URL 或上传成功。推送/Release 的实际状态记录在本次发布结果与 [TEST_REPORT.md](TEST_REPORT.md)。

版本兼容范围由 `package.json#engines.dsh` 决定，安装时由 DSH 按 `includePrerelease` 语义与运行版本核对。

## 9. v1.1.0 兼容性更新与后续策略（DSH 0.4.0-rc.2）

### 9.1 本次修改

- `package.json#engines.dsh` 从 `^0.3.0-rc.4` 扩大为 **`>=0.3.0-rc.4 <1.0.0-0`**，`version` 与常量/构建/测试期望更新为 `1.1.0`。下界保留对 0.3.0-rc.4 的支持；上界 `<1.0.0-0` 接受此前的所有 0.x 稳定版和预发布版，但不声明未验证的 1.0+。
- 运行时事件适配、设置格式、音效接口、Windows helper 与美术资源均未改变；这是版本声明与验证更新，不是功能重写。
- 依据见 [docs/API_VERIFICATION.md](docs/API_VERIFICATION.md) 的「v1.1.0 在 DSH 0.4.0-rc.2 的重新验证」，实机结果见 [TEST_REPORT.md](TEST_REPORT.md) 第 9 节。

### 9.2 为什么可以放宽到后续 0.x

- DSH 0.4.0-rc.2 实时的 `session/event`、`approval/request`、`user-questions/request`、`webServer.register` 与三个 Client 槽位契约都与本插件使用方式兼容；0.4 的 Cordis `EventOptions` 变更已被本插件既有写法满足。
- v1.1.0 在真实 DSH 0.4.0-rc.2 Desktop 中经插件管理器安装成功，worker 从 profile 安装副本启动，真实轮次产生通知并播放自定义音效；同类证据支持插件在 0.3.0-rc.4 至 0.4.0-rc.2 之间继续使用。
- **声明允许加载不等于逐版本实测**。后续 0.x 仍可能改变事件、槽位或路由；遇到新 DSH 版本应重新运行下列检查，并在需要时修复或收窄/调整范围，而不是把本次范围视为永久保证。

### 9.3 未来 DSH 版本兼容回归清单

1. 用 `cordis_inspect Runtime.getVersion` 读取实际运行版本；阅读安装内 `docs/upgrade-guide` 从上次验证版本到目标版本的索引与相关指南。
2. 实时核对 `session/event`（特别是 `turn/end` 原因）、`approval/request`、`user-questions/request`、`webServer.register`，以及 `sidebar.panellist`、`main`、`plugins.row.config` 槽位。
3. 在 `test/cordis.integration.mjs` 中维护接受/拒绝样例，使用安装自带的 `semver` 和 `includePrerelease: true` 验证；更新 `tools/build.mjs` 与 `test/pack-check.mjs` 中对范围的期望。
4. 运行 20 项单元测试、Cordis 集成、可选的 Windows 原生集成与 `npm run build`。
5. 通过插件管理器安装新的 `.tgz`，确认安装副本版本、worker 路径和槽位活跃；用真实结束轮次核对 `diagnostics.jsonl` 与 Windows 通知平台记录，保留用户原有设置/音频引用。
6. 更新版本号、CHANGELOG、Release Notes、README 的实测版本与兼容说明；只有完成检查的调用面才应扩大范围。读取/写入用户配置时必须继续避免覆盖真实设置或诊断。
