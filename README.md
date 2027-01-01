# DSH Notification

适用于 **DSH Desktop 0.3.0-rc.4 与 0.4.0-rc.2（Windows）** 的独立桌面提醒插件：当一轮对话真正完成，或工具/工作流正在等待你的确认时，即使 DSH 在后台或已最小化，也会发送原生 Windows Toast 提醒。

> 插件只做三件事：监听真实事件、发送通知、播放你选择的音效。它不是 AI Agent，不引入模型，不解析或猜测 AI 回复文本，也不使用轮询伪造事件。

## 功能

- **对话完成通知**：监听真实的持久化轮次结束事件 `turn/end`，只有 `reason.kind === "completed"` 的根会话轮次触发；标题 `DSH · 任务完成`，正文 `本轮工作已经完成，等待你的下一步指令。`。同一会话同一轮次只通知一次。
- **用户确认通知**：在 DSH 的真实等待瀑布上观察 `approval/request`（工具授权）和 `user-questions/request`（`ask_user_question`、计划审阅、需要用户决策的确认卡片）；标题 `DSH · 等待确认`，正文 `当前任务需要你的确认才能继续执行。`。普通 AI 回复里的问号不会触发。
- **确认优先**：等待确认的优先级高于普通完成通知；如果完成通知还在准备音效，确认通知可以抢占它，先显示确认，再补发完成提醒。
- **Windows 原生 Toast**：使用 Windows 运行时 `ToastNotificationManager`，由常驻 PowerShell 辅助进程发送；同一辅助进程在插件生命周期内复用，不会每条通知重新初始化通知服务。通知来源注册为 `DSH Notification`。
- **自定义角色图标**：通知与设置面板均使用本次提供的蓝发鲸鱼女仆 PNG 作为品牌图标。角色原图保持原样，仅生成保留透明背景的 256 / 128 / 64 px 缩放副本。
- **三种音效模式**：
  1. `Windows 默认通知音`：不启动自定义播放器，Toast 播放系统默认音。
  2. `自定义音效`：填写本地 **MP3 / WAV** 完整路径；Toast 静音，由插件自己的 WPF 音频播放器独立播放，避免系统音与自定义音重叠。支持试听/停止、0–100% 音量、恢复默认、清除引用；路径无效、文件被删除或解码失败时自动回退 Windows 默认通知音。
  3. `静音模式`：只显示视觉通知，不播放任何声音。
- **设置面板**：左侧栏 `DSH Notification` 入口 + 插件页配置入口。包含总开关、完成通知开关、确认通知开关、三模式音效、路径填写/应用/试听/恢复/清除、音量滑块、显示通知图标、使用“大肥鱼”角色图标、测试按钮、系统通知权限提示与保存状态。
- **健壮性**：同轮去重、确认请求去重、快速连续多轮、路径缺失、格式错误、解码失败、通知服务不可用、系统通知权限关闭、配置损坏恢复、原子写入、插件卸载/禁用清理进程和监听器。通知或音频失败不会抛出到 DSH 主流程。
- **本地数据**：配置、诊断和任何测试音频都不写入 DSH 核心、其他插件或公开仓库。设置和诊断只包含最少信息；诊断不记录标题、正文、音频路径、会话标识或错误堆栈。

## 支持版本

| 项目 | 支持范围 |
| --- | --- |
| DSH | `package.json#engines.dsh` 为 `>=0.3.0-rc.4 <1.0.0-0`：接受 **0.3.0-rc.4 以及其后全部 0.x 版本**（包含 0.4、0.5…0.9 的稳定版与预发布版，采用 DSH 的 `includePrerelease` 匹配语义） |
| 实测版本 | **v1.1.0 已在 DSH Desktop 0.4.0-rc.2（Windows）实测**；v1.0.0 曾实测 DSH Desktop 0.3.0-rc.4，核心事件/槽位/HTTP 接口在 0.4 保持兼容 |
| 操作系统 | Windows 10/11；通知与自定义音效依赖 Windows PowerShell 5.1、WinRT Toast 与 WPF MediaPlayer |
| 未来 0.x / 1.0+ / macOS / Linux | 后续 0.x 依据 DSH 升级指南未发现影响本插件的破坏性变更，允许加载但不代表逐版本实测；1.0+ 未声明兼容。非 Windows 平台会显示通知服务不可用，不使用伪造通知 |
| 运行时 npm 依赖 | **无**；无需 `npm install`、无需编译、无需额外播放器 |

## 自定义提醒音效（重点说明）

本插件**不内置任何音频文件**，也**不提供 B 站音频抓取、破解下载、绕过授权或打包功能**。仓库中不包含任何「哦鲸鲸」或其他第三方音频。

你可以自行寻找并取得授权的音频资源，并自行配置到本插件：

1. 准备一个你有权使用的本地 `.wav` 或 `.mp3` 文件（可以是自己录制的、购买的、明确开放授权的，或你有其他合法使用权的）。
2. 打开左侧栏 **DSH Notification**，在「提醒音效」中选择 **自定义音效**。
3. 在「本地音频文件路径」中填写**带盘符的完整路径**，例如 `D:\Sounds\my-approved-reminder.mp3`，然后点击 **应用路径** 或按 Enter。
4. 点击 **试听** 检查效果，拖动 **音量** 滑块调整到合适大小（0% 为无声，100% 为播放器最大音量）。试听使用当前草稿路径与已保存/实时保存的音量；修改路径、音量或模式会停止仍在播放的旧试听。
5. 点击 **发送测试通知** 检查完整流程；或直接等下一次对话完成/等待确认。

路径建议指向你长期保留的合法文件位置。插件不会把音频复制到自己的目录，也不会将路径或音频上传到网络。清除引用或删除原文件后，下一条提醒会使用 Windows 默认通知音；若当前设置为自定义但路径不可用，面板会明确显示“已自动回退”。

## 安装

插件通过 DSH 插件管理器（Bundle 机制）安装，不修改 DSH 核心源码。安装完成后打开或刷新 DSH，侧栏会出现带角色头像的 **DSH Notification**；配置也可从插件详情中 `dsh-notification` 行的配置按钮进入。

### 方式 A：GitHub 固定提交安装（推荐给其他 DSH 用户）

仓库地址：`https://github.com/EmeryMerritt/DSH-Notification`。

在 DSH Desktop 0.4.0-rc.2 中：

1. 打开 **Plugins（插件）** → **Add plugin（添加插件）**。
2. 输入固定到完整提交的 Git 地址（**使用下方完整 40 位 commit SHA，不要用会移动的 `main` 或 `v1.1.0` 标签**）：

   ```text
   github:EmeryMerritt/DSH-Notification#5efc154c5808ded3c92e5cc9ddb8d0e5449a0d37
   ```

   或等价的 HTTPS Git 地址：

   ```text
   git+https://github.com/EmeryMerritt/DSH-Notification.git#5efc154c5808ded3c92e5cc9ddb8d0e5449a0d37
   ```

3. 等待安装完成并确认 **DSH Notification** 处于启用状态。DSH 0.3.0-rc.4 / 0.4.0-rc.2 的插件管理器支持 Git 依赖并按完整 commit 固定；本插件没有安装脚本或运行时依赖，不需要在插件仓库运行构建命令。

> v1.0.0 的固定提交安装仍可使用 `github:EmeryMerritt/DSH-Notification#fcb1ec7e9cb33cc064ca6baf8983b358a77afca7`，但它只支持 0.3.x；0.4.0-rc.2 用户请使用 v1.1.0 的固定 SHA。v1.1.0 的完整 SHA 与发布说明见 [版本与提交](#版本与提交) 与 [docs/RELEASE_NOTES_v1.1.0.md](docs/RELEASE_NOTES_v1.1.0.md)。

### 方式 B：Tarball 直接安装（不接触源码）

文件名：

```text
dsh-notification-1.1.0.tgz
```

**v1.1.0 附件上传状态：** v1.1.0 的 Release 页已经发布，但本构建机在向 GitHub 上传二进制附件时，`uploads.github.com` 经本地网络持续返回 502，因此 **Release 页目前没有该 `.tgz` 附件**。请优先使用方式 A 的固定提交安装；或按「构建与可安装包」在本机运行 `npm run build` 生成 `dist/dsh-notification-1.1.0.tgz`，再在 DSH Desktop 的 **Plugins → Add plugin** 中输入该文件的绝对路径安装。若日后 Release 页出现 `dsh-notification-1.1.0.tgz`，也可直接下载后按同样方式安装。无需解压；若 DSH 页面不接受 `.tgz` 路径，可改用方式 A，或解压出 `package/` 目录后以本地目录方式安装。

关于实际 tarball 安装测试：v1.1.0 已通过 `dist/dsh-notification-1.1.0.tgz` 在 DSH 0.4.0-rc.2 安装并运行。实装后最终文档更新只改变了说明文件；最终包的 22 个运行时文件与实测副本逐字节相同，详见 [TEST_REPORT.md](TEST_REPORT.md) 第 9 节。

### 方式 C：本地目录安装（开发/离线）

1. 取得源码目录或解压 `.tgz`，目录须直接包含 `package.json`、`index.js`、`client.js` 与 `cordis.patch.yml`。
2. 打开 DSH Desktop → **Plugins（插件）** → **Add plugin（添加插件）** → 输入/选择该本地目录。
3. 确认出现 **DSH Notification** 并启用；刷新/重开页面后使用侧栏入口。

本地目录安装链接的是源码目录；**不接触源码的其他用户应使用方式 A 或 B**。`.tgz` 安装会把包文件安装进 DSH profile 的依赖目录，之后即使删除源码仓库也不影响插件运行。

## 使用与配置说明

| 设置 | 默认值 | 行为 |
| --- | --- | --- |
| 总通知开关 | 开 | 关闭后停止所有事件通知（完成/确认），但「发送测试通知」仍可手动测试当前配置。 |
| 对话完成通知 | 开 | 只对 `turn/end` 且 `reason.kind === "completed"` 的非子智能体会话触发，每会话每轮一次。 |
| 用户确认通知 | 开 | 观察真实 `approval/request` 与 `user-questions/request`，并按调用 ID 去重。 |
| 提醒音效 | Windows 默认通知音 | 三选一：默认 / 自定义本地 MP3·WAV / 静音。更改模式、路径或音量会停止仍在播放的旧试听，新设置随即生效。 |
| 本地音频文件路径 | 空 | 仅接受绝对本地路径、`.mp3` 或 `.wav`。保存的是引用；不会复制或修改源文件。未点击应用时只显示“已编辑，尚未应用”。 |
| 音量 | 70% | 0–100%，作用于自定义播放器的 `MediaPlayer.Volume`；默认/静音模式不显示滑块。 |
| 显示通知图标 | 开 | 关闭时 Toast 的自定义内容不添加 `appLogoOverride` 图片，也不显示角色/铃铛大图标。 |
| 使用“大肥鱼”角色图标 | 开 | 开：蓝发鲸鱼女仆 PNG；关：通用铃铛图标（用于 Toast 内容）。设置页品牌头像始终使用角色图。 |
| 发送测试通知 | — | 按当前外观与音效（含刚编辑的路径/音量）发送 `DSH · 测试通知`，绕过总开关与事件开关，便于检查权限和声音；自定义音效失败时同样回退默认音。 |

### 系统通知权限

- 面板顶部状态显示当前是否已启用。若 Windows 关闭了本应用通知，面板显示「Windows 系统通知已关闭」提示，测试按钮会返回失败而不是伪报成功。
- 可在 **Windows 设置 → 系统 → 通知** 中找到 `DSH Notification` 并开启。首次发送时系统会创建对应通知设置记录。
- Windows 可能在通知卡片上保留系统来源标识；「显示通知图标」控制的是 Toast XML 中的大图标，而不是移除 Windows 的系统应用徽标。

### 本地数据位置

- 优先遵循环境变量 `DSH_NOTIFICATION_DATA_DIR`。
- 本工作站（Windows 上存在 `I:\LIFECRAFT\plugin`）默认写入 `I:\LIFECRAFT\data\dsh-notification\`。
- 其他 Windows 安装默认写入 `%LOCALAPPDATA%\DSH-Notification\`；不会写入 DSH 核心或业务目录。
- `settings.json` 保存以上设置；写入采用“临时文件 + 原子重命名”。损坏的 JSON 会被移到 `settings.json.corrupt-<时间>.bak`，然后恢复默认值；字段级非法值只回退该字段。
- `diagnostics.jsonl` 仅追加最近通知的发送结果（时间、事件类型、Toast 状态、音效模式、是否回退及失败代码），用于排障和测试证据，不包含文案、路径或会话数据；超过 256 KiB 自动清空重写。
- 对 Windows 通知来源，辅助进程会在当前用户注册表 `HKCU\Software\Classes\AppUserModelId\DSH.Notification` 下写入显示名、图标位置等身份信息（一次初始化，无需管理员权限）。这是 Windows 原生通知所必需的系统身份注册，不是业务数据。

### 使用环境与限制

- 仅 Windows 桌面版 DSH（v1.1.0 已实测 0.4.0-rc.2，v1.0.0 曾实测 0.3.0-rc.4；均使用 Windows PowerShell 5.1 / WPF / WinRT）支持桌面通知和音频。其他平台会显示“不受支持”，不会崩溃。
- Toast 点击跳转回对话不在 v1.x 范围内。
- 音频文件路径由用户输入，插件只做本地读取与播放；不会验证音频内容版权，请只使用你有权使用的文件。
- 「发送测试通知」刻意绕过总开关/事件开关，方便在关闭自动提醒时检查配置；它不是事件监听器。
- 子智能体的完成轮次不会单独提醒，避免多 Agent 运行时刷屏；根会话完成后提醒。

## 卸载

### 从 DSH 移除插件

1. 打开 **Plugins（插件）**，找到 **DSH Notification**。仅关闭开关（Disable / 停用）会停止监听器与通知辅助进程，但保留已安装包与设置；要彻底移除请使用 **Uninstall / 卸载**（或插件管理器的 Remove bundle）。
2. 卸载后插件 bundle 与常驻 PowerShell 通知辅助进程会被移除，不会再收到 DSH Notification 的提醒。建议重新打开 DSH 或刷新页面，确认侧栏入口消失。
3. 如果还希望清除本地设置/诊断，请先关闭 DSH（确保辅助进程退出），再删除下列插件数据目录（按实际位置取其一）：
   - 环境变量 `DSH_NOTIFICATION_DATA_DIR` 指向的目录；
   - `I:\LIFECRAFT\data\dsh-notification`（仅本工作站布局）；
   - 其他 Windows 安装的 `%LOCALAPPDATA%\DSH-Notification`。
4. 可选的系统身份清理（不影响 DSH 本体）：确认没有该插件的通知进程后删除当前用户注册表键 `HKCU\Software\Classes\AppUserModelId\DSH.Notification`，并在 Windows 通知设置中移除对应应用记录。

插件卸载不会自动删除你的音频源文件；插件从未复制这些文件。

## 故障排查

| 现象 | 检查与处理 |
| --- | --- |
| 侧栏没有 **DSH Notification** | 确认已在 Plugins 中启用且版本为 `1.1.0`（DSH 0.4 请勿继续使用仅声明 0.3.x 的 v1.0.0）；刷新页面或重新打开 DSH。若插件显示异常，查看 DSH 插件详情诊断，并确认 `engines.dsh` 与当前 DSH 版本兼容。 |
| 面板提示“Windows 系统通知已关闭”或测试按钮失败 | 打开 **Windows 设置 → 系统 → 通知**，允许 `DSH Notification`，关闭专注助手/勿扰模式后重试。测试失败时顶部状态也会刷新为真实受限状态。 |
| 默认音听不到 | 检查系统输出设备、音量与静音；确认音效模式不是「静音模式」；运行一次「发送测试通知」。 |
| 自定义音效不播放或自动回退 | 确认在「提醒音效」选中自定义、填写的是带盘符的绝对路径、扩展名为 `.wav` 或 `.mp3` 且文件有效；点击 **应用路径**，点 **试听** 检查；把音量调到大于 0%。路径失效或解码失败时会显示“已自动回退到 Windows 默认通知音”。 |
| 改完音量或路径仍用旧声音 | 路径需点击 **应用路径**（或按 Enter）；音量在停止拖动约 450ms 后自动保存。若页脚显示“尚未应用/尚未保存”，按提示应用、重新拖动或点击试听/测试。 |
| 通知出现但内容/图标不对 | 确认使用的是本插件 `dsh-notification` 的配置面板；关闭「显示通知图标」时 Windows 仍可能显示系统来源徽标。可切换使用“大肥鱼”角色图标并发送测试对比。 |
| 重复或缺失提醒 | 同一会话同一轮只会完成通知一次；子智能体轮次不单独通知；确认提示默认开启且 DSH 确认卡片确实出现。不要在 Plugins 中同时保留目录版与 tarball 版安装。 |
| 通知服务不可用 / 辅助进程反复退出 | 确认在 Windows 桌面版 DSH 中运行，且 `%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe` 可用；检查安全软件是否拦截。插件会返回错误或回退，不会让 DSH 崩溃。重启 DSH 会重新启动单个常驻 worker。 |
| 设置损坏或想恢复默认 | 关闭 DSH 后删除数据目录内的 `settings.json`（或改名备份）；下次启动恢复默认设置。损坏文件原本会被自动改名为 `settings.json.corrupt-<时间>.bak`。 |
| 安装 GitHub / tarball 失败 | 确认 Git 地址固定为完整 40 位 commit SHA（不是分支/标签），并检查网络与代理。Tarball 安装失败时改用本地目录安装。若提示版本不兼容，v1.1.0 要求 DSH `>=0.3.0-rc.4 <1.0.0-0`（实测至 0.4.0-rc.2）；DSH 1.0+ 暂未声明兼容，不要强行忽略兼容检查。 |

排障信息位于插件数据目录的 `diagnostics.jsonl`（仅结果代码、时间、事件类型与音效模式，不含正文、音频路径或账号信息）。

## 依赖说明

- **运行时**：无 npm 第三方依赖。Host 仅使用 Node 内置模块；Windows 通知与音频使用系统自带的 Windows PowerShell 5.1、WinRT `Windows.UI.Notifications` 与 WPF `System.Windows.Media.MediaPlayer`。
- **DSH 兼容范围**：`engines.dsh: ">=0.3.0-rc.4 <1.0.0-0"`。v1.1.0 基于 DSH 0.4.0-rc.2 的真实升级指南、实时事件/服务/槽位契约与安装运行验证；v1.0.0 已完成 0.3.0-rc.4 实机验证，核心事件、槽位与 HTTP 载体在 0.4 中未发生破坏性变更。允许后续 0.x 加载，但未来版本仍应在升级后重跑兼容测试。
- **开发/维护**：Node.js 22.19+（本机 Node 24）；仅重建图片副本时需要 Python + Pillow（`tools/build-assets.py`，运行插件不需要）。测试使用 Node 内置 `node:test`。

## 从源码运行与测试

```powershell
cd I:\LIFECRAFT\plugin\DSH-Notification
npm run build
node --test test/*.test.mjs
node test/native.integration.mjs
```

原始插件的 Host/Client 架构、事件验证依据、API、数据模型和扩展说明见 [DEVELOPMENT.md](DEVELOPMENT.md)；详细测试步骤与结果见 [TESTING.md](TESTING.md)、[TEST_REPORT.md](TEST_REPORT.md)。

## 构建与可安装包

```powershell
npm run build
```

正式构建会验证 Host ESM、预构建 Client、`cordis.patch.yml`、角色 PNG、音效引用接口、Windows helper 语法和包清单，再调用 `npm pack` 产出：

```text
dist/dsh-notification-1.1.0.tgz
dist/SHA256SUMS.txt
dist/build-manifest.json
```

`dist/` 是本地构建产物目录，不提交到 Git；GitHub Release 上传 `dist/dsh-notification-1.1.0.tgz`。最终压缩包的准确大小与 SHA-256 由未提交的 `dist/SHA256SUMS.txt` 和 `dist/build-manifest.json` 记录；它们必须在全部发布文档定稿后重新构建得出，不能用中间构建的哈希代替。

## 许可证

代码与通用铃铛图标采用 **MIT**。用户提供的**角色美术素材**（`assets/notification-fish*.png`）**不在 MIT 授权范围内**，权利归项目所有者保留，详见 [LICENSE](LICENSE)。仓库不包含第三方音频。

## GitHub 发布状态

仓库已托管在 GitHub：`https://github.com/EmeryMerritt/DSH-Notification`（公开仓库）。

- v1.0.0 Release：<https://github.com/EmeryMerritt/DSH-Notification/releases/tag/v1.0.0>
- **v1.1.0 Release（已发布）**：<https://github.com/EmeryMerritt/DSH-Notification/releases/tag/v1.1.0>
- `main`、`v1.1.0` annotated tag（指向 `f0781a704035ba268188d3499206153a7585182a`）已推送到 `origin`；发布说明见 [docs/RELEASE_NOTES_v1.1.0.md](docs/RELEASE_NOTES_v1.1.0.md)。
- **v1.1.0 二进制附件未上传成功**：GitHub API 能创建 Release，但上传接口主机 `uploads.github.com` 在本机网络下返回 502（直连亦不可用），Release 页经查询 `assets: []`。这不是静默成功，也没有伪造附件 URL；本地最终 tarball、哈希与校验文件保留在 `dist/`，推荐用固定提交 `5efc154c5808ded3c92e5cc9ddb8d0e5449a0d37` 安装。

日后具有正常 GitHub 上传网络的维护者可在同一 Release 补传附件（本机当前 `gh` 不可用；也可以通过 GitHub 网页或 API）：

```powershell
gh release upload v1.1.0 dist/dsh-notification-1.1.0.tgz
```

发布流程见 [DEVELOPMENT.md](DEVELOPMENT.md) 的「发布」一节。

## 版本与提交

- 版本：`1.1.0`（`package.json` / `CHANGELOG.md` / Git tag `v1.1.0`）。
- v1.1.0 GitHub 固定提交安装所引用的完整提交 SHA：`5efc154c5808ded3c92e5cc9ddb8d0e5449a0d37`（v1.1.0 运行时/兼容更新提交）。
- v1.0.0 历史运行时提交（仅适用于 0.3.x）：`fcb1ec7e9cb33cc064ca6baf8983b358a77afca7`。

> 固定提交安装使用上面的完整 40 位 SHA，而不是可能移动的分支或标签；后续文档提交若未改动运行时代码，仍可安全固定到该运行时提交。
