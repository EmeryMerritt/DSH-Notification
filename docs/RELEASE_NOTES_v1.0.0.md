# DSH Notification v1.0.0

正式发布：2026-12-23（Asia/Shanghai）

DSH Notification 是适用于 **DSH Desktop 0.3.0-rc.4（Windows）** 的独立桌面提醒插件：对话完成或真实等待确认时发送原生 Windows Toast；支持在左侧栏打开的轻量设置面板，以及 Windows 默认音、自定义本地 MP3/WAV 引用、静音三种音效模式。

## 安装

### GitHub（固定完整 commit SHA）

在 DSH Desktop 0.3.0-rc.4 的 **Plugins → Add plugin** 输入：

```text
github:<GITHUB_OWNER>/DSH-Notification#fcb1ec7e9cb33cc064ca6baf8983b358a77afca7
```

或：

```text
git+https://github.com/<GITHUB_OWNER>/DSH-Notification.git#fcb1ec7e9cb33cc064ca6baf8983b358a77afca7
```

`<GITHUB_OWNER>` 是实际托管仓库的 GitHub 账号；`fcb1ec7e9cb33cc064ca6baf8983b358a77afca7` 是本次 `v1.0.0` 的完整 40 位运行时提交哈希（见仓库 [README](../README.md#版本与提交) 或 Release 页）。固定 SHA 可避免分支/标签移动造成版本漂移。当前构建机没有可用的 GitHub CLI 认证，因此仓库与 Release 地址尚未发布；发布后由仓库所有者替换账号占位符。

### Tarball

下载 Release 附件 `dsh-notification-1.0.0.tgz`，在 **Plugins → Add plugin** 输入它的本地绝对路径（或在可访问时填 Release 附件 HTTPS 地址）。不需要解压，不需要安装 npm 依赖或构建工具。

## 本次发布内容

- Host ESM 插件：`index.js` + `src/host/*`、`src/config.js`、`src/constants.js`。
- 预构建 DSH Client 模块：`client.js`，注册 `sidebar.panellist`、`main`、`plugins.row.config`。
- `cordis.patch.yml` 仅插入 `dsh-notification` 一行。
- 角色原图 `assets/notification-fish.png`（保持所提供原图的 SHA-256）与 256/128/64 RGBA 副本；原创通用铃铛图标。
- 常驻 WinRT 通知辅助脚本 `scripts/notification-worker.ps1` 与 WPF 音频脚本 `scripts/audio-player.ps1`。
- 音效仅引用用户选择的本地合法 MP3/WAV；不内置、不下载、不抓取、不上传任何音频。
- 正式构建与说明：`tools/build.mjs`、README、DEVELOPMENT、TESTING、TEST_REPORT、LICENSE、本说明。

## 兼容性与依赖

- 目标：Windows 上的 DSH Desktop `0.3.0-rc.4`；`engines.dsh` 为 `^0.3.0-rc.4`。
- 无运行时 npm 依赖；无安装脚本。
- 系统能力：Windows PowerShell 5.1、WinRT `Windows.UI.Notifications`、WPF `System.Windows.Media.MediaPlayer`。
- 其他 DSH 版本、macOS、Linux 未验证，不应假定可用。

## 验证摘要

- 自动构建：`npm run build` 验证 Host/Client/patch/PNG/音频接口/Windows helper/包清单并产出 `dist/dsh-notification-1.0.0.tgz`。
- 单元测试：20 项全部通过（配置、事件、优先级、回退、HTTP 接口）。
- 真实 DSH Cordis 运行时集成：通过。
- 真实 Windows 原生集成：WAV、MP3、音量回读、常驻 WinRT worker、中文 Toast、自定义图标、静音标志、真实损坏 MP3 回退默认音。
- 真实 DSH 对话轮次：默认音、自定义 WAV、恢复默认音均产生 `toast:"shown"`；禁用插件期间无新增通知。
- 安装验证：本地目录重新安装产生真实完成通知；`.tgz` 已由插件管理器安装为 profile 独立副本，并在全新隔离 DSH profile/进程中以安装副本成功启动 worker、加载角色图标、试听自定义 WAV 并发出真实通知。实际结果与 HMR 缓存说明见 [TEST_REPORT.md](../TEST_REPORT.md)。

## 已知边界

- 实机界面截图受当前会话的 Computer Use 授权限制未取得；没有用模拟页面代替。
- 真实桌面审批卡片→Toast、最小化窗口状态、完整退出并重启 DSH Desktop 仍列为待人工验收项；确认事件层和原生组件已验证。
- 未做声学录音/响度测量。
- 点击 Toast 跳转回会话不在 v1.0.0 范围内。

完整细节、许可证范围（代码 MIT；角色美术另行保留）与卸载/排障说明见仓库 [README](../README.md)、[TEST_REPORT](../TEST_REPORT.md)、[LICENSE](../LICENSE)。
