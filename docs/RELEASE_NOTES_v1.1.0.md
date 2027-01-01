# DSH Notification v1.1.0

发布日期：2027-01-01

v1.1.0 是 DSH Desktop 0.4.0-rc.2 兼容性更新。功能与设置格式保持不变，现有 `settings.json`、自定义音频引用、图标与通知行为继续沿用 v1.0.0。

## 兼容性变化

| 项目 | v1.0.0 | v1.1.0 |
| --- | --- | --- |
| `engines.dsh` | `^0.3.0-rc.4` | **`>=0.3.0-rc.4 <1.0.0-0`** |
| 0.3.0-rc.4 | 已实测 | 保留支持（同一套核心 API） |
| 0.4.0-rc.2 | 被版本要求拒绝，无法加载 | **已实测加载、通知、设置/音效 API** |
| 后续 0.x（如 0.4.x、0.5.x…0.9.x，含预发布） | 拒绝 | 允许加载；依据 DSH `includePrerelease` 语义；未来版本仍需升级后回归测试 |
| 1.0.0 及以上 | 拒绝 | 仍不声明兼容（未验证的破坏性大版本） |

## 在 0.4.0-rc.2 上确认没有 API 迁移项

依据已安装 DSH 0.4.0-rc.2 的升级指南索引及各阶段摘要：

- `v0.3.0-rc.4`：agent factory、`agent/request-finish`、compaction、credentials、CUA、Session 目录/持久化、subagent、工具注册表等变更均不触及本插件使用的事件、slot、Web 路由或 Windows 辅助程序。
- `v0.4.0-alpha.1`：`ctx.on()` 不再接受布尔值第三参；本插件已使用 `{ prepend: true, global: true }` 对象形式，无需修改。其他 Forge/Workspace/Subagent 变更不适用。
- `v0.4.0-alpha.2`：timer 服务改名、Agent 创建入口、workspace files、搜索、输入触发、会话内容宽度等变更均不涉及本插件的接口；本插件未注入 `timer`。
- `v0.4.0-alpha.3`：LLM map 类型声明位置变化，本插件不扩展 LLM 类型映射，不适用。

实时 `cordis_inspect` 确认 `session/event`、`approval/request`、`user-questions/request` 的签名/模式与 0.3.0-rc.4 一致，`webServer.register(route)` 仍存在，`sidebar.panellist` 仍为预期的面板图标插槽。

## 安装

GitHub 仓库：<https://github.com/EmeryMerritt/DSH-Notification>

在 DSH Desktop 的 **Plugins → Add plugin** 输入固定到完整提交的地址：

```text
github:EmeryMerritt/DSH-Notification#5efc154c5808ded3c92e5cc9ddb8d0e5449a0d37
```

或：

```text
git+https://github.com/EmeryMerritt/DSH-Notification.git#5efc154c5808ded3c92e5cc9ddb8d0e5449a0d37
```

`5efc154c5808ded3c92e5cc9ddb8d0e5449a0d37` 为 v1.1.0 的完整 40 位运行时/兼容更新提交 SHA（见 README 的「版本与提交」）。

Release 页已发布：<https://github.com/EmeryMerritt/DSH-Notification/releases/tag/v1.1.0>。

Tarball 附件名为 `dsh-notification-1.1.0.tgz`。**本版本上传二进制附件时，构建环境的 `uploads.github.com` 持续返回 502，因此该 Release 目前没有附件**；请优先使用上面的 GitHub 固定提交安装，或按仓库 README 的「构建与可安装包」运行 `npm run build` 后安装 `dist/dsh-notification-1.1.0.tgz`。若日后 Release 页出现该附件，可直接下载后在 **Plugins → Add plugin** 输入其本机绝对路径。仓库 `main` 与 `v1.1.0` 标签均已推送，固定提交安装不依赖该附件。

已有 v1.0.0 用户的操作：

1. DSH 0.4 用户请卸载/禁用旧的 1.0.0 并安装 v1.1.0（旧版因 `engines.dsh` 被 DSH 0.4 拒绝，不会运行）。
2. DSH 0.3.x 用户升级到 v1.1.0 可选；v1.1.0 继续接受 0.3.0-rc.4。
3. 原设置文件位于独立插件数据目录，不随包卸载删除；升级版本无需迁移设置或重新导入音频。

## 验证摘要

- Node 单元测试、真实 Cordis 运行时集成（含 semver 范围断言）、正式构建与打包清单检查均通过；
- 在运行的 DSH Desktop 0.4.0-rc.2 中安装 v1.1.0 并确认插件不再被拒绝、侧栏/主面板/配置页槽位活跃、常驻 worker 从 profile 安装副本启动；
- 保留原有设置与音频引用；完成真实轮次后产生完成通知记录（本地时间与 Windows 通知平台时间一致），自定义音效播放成功；
- 旧版 v1.0.0 的测试、已知限制与验收边界保留在仓库 [TEST_REPORT.md](../TEST_REPORT.md) 的历史章节中；截图/实机确认卡片等原有边界未被本版本宣称已消除。
