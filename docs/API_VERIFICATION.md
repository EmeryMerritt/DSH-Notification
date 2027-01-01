# DSH API 验证依据

> 下文主体为 v1.0.0 在 DSH **0.3.0-rc.4** 的原始验证记录；v1.1.0 在 DSH **0.4.0-rc.2** 的重新验证见文末「v1.1.0 在 DSH 0.4.0-rc.2 的重新验证」。

所有 API 名称均来自安装中的 `D:\deepseek\resources\app.asar\dsh\`（文件读取工具可穿越 ASAR）或连接运行中 Host/Client 的 `cordis_inspect` 结果，没有从猜测补全。

## 版本与安装

- `cordis_inspect({ platform: 'host', provider: 'Runtime', method: 'getVersion' })` 返回 `{ "version": "0.3.0-rc.4" }`。
- `DSH_INSTALL_DIR=D:\deepseek\resources\app.asar\dsh\node_modules\@deepseek-ai\dsh`；该目录 manifests 为 `@deepseek-ai/dsh@0.3.0-rc.4`，桌面 `package.json` 为 `@deepseek-ai/dsh-desktop@0.3.0-rc.4`，Electron `44.11.5`。
- Host 进程由桌面主进程以 Node-mode utility 启动 `@deepseek-ai/dsh-desktop-host/lib/index.js`；该包描述为 “Private Node-mode host process for the Electron desktop application”，不是 Electron 渲染器。

## 完成事件：`session/event` + 持久化 `turn/end`

实时 `cordis_inspect Event.listEvents { event: "session/event" }` 给出：

```text
mode: emit
signature: 'session/event'(this: Scoped<Session>, session: Session, event: SessionEvent): void
description: Post-commit, fire-and-forget append feed … observer failures are logged and contained …
```

同一响应的引用类型：

```ts
interface SessionEventMap {
  'turn/start': { turn: number }
  'turn/end': { turn: number; reason: TurnEndReason }
  'step/start': { turn: number; step: number }
  'step/end': { turn: number; step: number }
  'assistant/message': { turn: number; step: number; message: AssistantMessage; stream: ...; ... }
  // ...
}

interface TurnEndReasonMap {
  completed: { kind: 'completed' }
  aborted: { kind: 'aborted'; reason: TurnEndCancelCause }
  blocked: { kind: 'blocked' }
  error: { kind: 'error'; error: LlmFailure }
  'max-tokens': { kind: 'max-tokens' }
  interrupted: { kind: 'interrupted' }
  forked: { kind: 'forked' }
}
```

`SessionEvent` 形状为 `{ type, seq, time, data, ignorable?, surfaceOp?, sourceEventSeqs? }`。因此插件监听 `(session, event) => event.type === 'turn/end' && event.data.reason.kind === 'completed'`，并读取 `session.header.origin`、`session.id`、`event.data.turn` 去重。实现没有读取 `assistant/message` 文本。

## 工具授权等待：`approval/request`

实时契约：

```text
mode: waterfall
signature: 'approval/request'(this: Scoped<Agent>, req: ApprovalRequestEvent, next: () => Promise<ApprovalOutcome>): Promise<ApprovalOutcome>
description: Ask composed answerers for one decision. Return an outcome to claim the request or call next() to delegate.
```

```ts
interface ApprovalRequestEvent {
  readonly agent: Agent
  readonly toolName: string
  readonly callId?: ToolCallId
  readonly reason?: string
  readonly displayReason?: { readonly en: string; readonly [locale: string]: string }
  readonly signal?: AbortSignal
}
type ApprovalOutcome = 'allowed-once' | 'rejected' | 'cancelled' | 'unavailable'
```

源码：

- `@deepseek-ai/dsh-user-approval/src/index.ts` 的 `request()`（243–261 行）先追加 `approval/asked`，再 `await this.decide(req, session)`，再追加 `approval/decided`；`decide()`（294–311 行）在 `policy === 'ask'` 时用 `this.ctx.waterfall(scopeTarget(...), 'approval/request', req, ...)` 异步等待应答链。`policy === 'never'` 在分发之前直接拒绝，不会触发通知。
- `@deepseek-ai/dsh-client-ui-approval/src/client/index.ts` 107–109 行：官方 UI 执行 `ctx.remote.$on('approval/request', function (request, next) { return answerApproval(ctx, this, request, next, registerPendingInteraction) })`，证明这就是桌面授权卡片真实等待用户的事件，而不是从模型文字推断。
- `@deepseek-ai/dsh-user-approval/src/types.ts` 44–58 行有 `approval/asked` / `approval/decided` 审计事件；插件选择观察 `approval/request` 的 `prepend` 顺序，因为它就在 UI 认领请求之前且仍包含 `toolName/callId`，避免等到用户已经决定后才观察审计事件。

为什么 `{ prepend: true }` 有效：`@deepseek-ai/cordis/src/events.ts` 的 `EventOptions`（121–127 行）明确 `prepend?: boolean` 与 `global?: boolean`；`register()`（318–325 行）用 `options.prepend ? 'unshift' : 'push'`；`waterfall()`（300–315 行）按 hooks 顺序依次调用并传入 `next()`，观察器调用 `next()` 后 UI 的终端应答者才收到请求并开始等待。本插件的观察器先通知、再原样委托，因此不会抢占决策权。

## 真实用户输入/确认卡片：`user-questions/request`

实时契约：

```text
mode: waterfall
signature: 'user-questions/request'(this: Scoped<Agent>, request: AskUserQuestionRequestEvent, next: () => Promise<AskUserQuestionAnswer>): Promise<AskUserQuestionAnswer>
description: Ask composed answerers for structured user input. Return an answer to claim the request or call next() to delegate.
```

```ts
type AskUserQuestionRequestEvent = {
  questions: AskUserQuestionItem[]
  agent?: Agent
  signal?: AbortSignal
} & (
  | { wait?: { callId: ToolCallId; timed?: boolean }; timeout?: never }
  | { wait?: never; timeout: { readonly id: QuestionTimeoutId } }
)
```

`@deepseek-ai/dsh-user-questions/src/index.ts`：

- `ask()`（361–438 行）校验问题与意图（含 `approval`、`plan-review`）；需要等待时走 `dispatch()`。
- `dispatch()`（440–465 行）调用 `this.ctx.waterfall('user-questions/request', request, noAnswerer)`（有 agent 时带 scope）。`noAnswerer` 会抛 `NO_PROVIDER`；桌面 UI 的应答者认领并等待用户。
- `AskUserQuestionIntent` 可携带 `callId`（计划审阅）或 `wait.callId`（定时 `ask_user_question`）；插件据此把同一调用在 `approval/request` 与 `user-questions/request` 间去重。

该路径是结构化工具/UI 提问，不是 AI 自由文本。插件的观察器仍只调用 `next()`，不返回任何 `AskUserQuestionAnswer`。

## 插件入口、配置与 UI 槽位

- Host 导出：`export const inject = ['webServer']; export async function apply(ctx) {...}`（与 `@deepseek-ai/dsh-agent-preset/skills/dsh-doc/references/host-plugin.md` 的函数形式一致）。
- 实时 Service 目录确认 `webServer` 存在，契约 `register(route: WebRoute | WebResourceRoute): () => void`；`@deepseek-ai/dsh-host-webserver/src/index.ts` 117–143 行声明 `WebRoute { kind, path, handler, auth? }`，一条 `prefix` 路由同时匹配路径本身与子路径，默认 `auth: required`。本地社区插件也使用同样模式，但本插件只依赖公开 Service 契约。
- `cordis_inspect Config.listConfigs { name: 'dsh-notification' }` 显示安装后的 Host 行 `include:dsh-notification`，`status: absent`（本插件不导出 `Config`，设置由独立 JSON 管理，不要求 profile patch 中存配置）。
- 实时 Client `Slots.listSubTree` 在安装后显示：
  - `sidebar.panellist` occupant `{ registrant: "dsh-notification", id: "dsh-notification", order: 40, active: true }`；
  - `main` occupant `{ registrant: "dsh-notification", key: "dsh-notification", active: true }`；
  - `plugins.row.config` occupant `{ registrant: "dsh-notification", key: "dsh-notification#dsh-notification", active: true }`。
- `dsh-client-ui-sidebar/README.md` 40–46 行说明：`sidebar.panellist` 添加带 `id/label` 的图标，`main` 用同一个 `id` 作为 key，选中时渲染主面板。
- `dsh-client-ui-plugin-manager/lib/client.js` 的 `rowConfigKey(bundle,rowId)` 返回 `<bundle>#<rowId>`；它用 `renderSlot('plugins.row.config',{view:'summary'},{entryKey:key})` 渲染行简介、用 `{view:'page'}` 渲染详情正文。本插件的 `RowConfigView` 据此只在 `page` 视图挂载完整设置面板。
- Client 模块格式来自 `dsh-doc` 的 `templates/decoration/client.js`：`window.__ModuleLoader__.load({ id, factory(require) { ... return { inject, apply } } })`；只从模块表 `require('react')`，不加载内部 UI 包。
- Locale：实时 Client Service `locale` 提供 `getLocale/subscribe/register/bind`；实际可用的 `--dsw-alias-*` 颜色 token 由 `Theme.listTokens` 列出，本插件 CSS 只使用这些颜色变量。

## Windows 能力与当前运行限制

- Electron 主入口 `D:\deepseek\resources\app.asar\lib\main.js` 导入 `Notification`，但仅用于强制更新提醒（`main.js:23426-23429`），没有公开给动态插件的服务或方法。
- DSH Host 进程以 Node-mode 运行 `dsh-desktop-host/lib/index.js`，`dsh-desktop-host/package.json` 明确描述为私有 Node-mode host；在 Electron-as-Node 环境下 `require('electron')` 不可用，动态插件无法依赖 Electron `Notification`。
- 因而使用系统自带 WinRT `Windows.UI.Notifications.ToastNotificationManager`。实测 `.Setting = Enabled`，`Show()` 成功；注册表 `HKCU\Software\Microsoft\Windows\CurrentVersion\Notifications\Settings\DSH.Notification` 出现且 `LastNotificationAddedTime` 被更新，证明 Windows 通知平台接受并记录了本应用的通知。
- 当前审批策略为 `never`（用户会话设置），因此本次实机运行中不会人为触发需要用户确认的工具请求；确认监听通过真实 DSH Cordis 运行时集成测试（`test/cordis.integration.mjs`：后置插件以 `prepend` 先于已注册 UI 应答者执行、仍原样委托、同 `callId` 去重、fiber 释放后不再触发）与已安装运行时的槽位/资源证据验证，未通过改变用户审批设置来制造。详见测试报告。

## v1.1.0 在 DSH 0.4.0-rc.2 的重新验证

验证日期：2027-01-01（Asia/Shanghai）。被测插件 `dsh-notification@1.1.0`；实时 `cordis_inspect Runtime.getVersion` 返回 `0.4.0-rc.2`。本次只做面向本插件调用面的兼容性审计，不修改 DSH 安装或 profile 的版本。

### 实时契约

- **Event / `session/event`**：仍是 post-commit emit，签名 `'session/event'(this: Scoped<Session>, session: Session, event: SessionEvent): void`。引用类型仍定义 `turn/end: { turn: number; reason: TurnEndReason }`，原因枚举仍为 `completed | aborted | blocked | error | max-tokens | interrupted | forked`。依据：实时 `cordis_inspect Event.listEvents { event: "session/event" }`。
- **Event / `approval/request`**：仍是 waterfall，参数 `ApprovalRequestEvent` 仍有 `agent/toolName/callId/reason/displayReason/signal`，返回 `ApprovalOutcome` 并保留 `next()` 委派。依据：实时 `Event.listEvents { event: "approval/request" }`。
- **Event / `user-questions/request`**：仍是 waterfall，`AskUserQuestionAnswer` 与 `next()` 契约不变；插件继续只观察并原样委托。依据：实时 `Event.listEvents { event: "user-questions/request" }`。
- **Service / `webServer`**：目录仍存在 `register(route: WebRoute | WebResourceRoute): () => void`，`WebRouteKind = 'exact' | 'prefix'`，仍支持认证路由；本插件的 `kind: 'prefix'` 与 bearer 认证载体无需迁移。依据：实时 `cordis_inspect Service.listService { service: "webServer" }`。
- **Client 槽位**：安装 v1.1.0 后实时 `Slots.listSubTree` 显示 `sidebar.panellist`、`main`、`plugins.row.config` 均存在且 `dsh-notification` 占用者为 `active: true`；主面板注册 key 为 `dsh-notification`，配置行 key 为 `dsh-notification#dsh-notification`。

### 升级指南审计

读取安装中的 `@deepseek-ai/dsh/docs/upgrade-guide/README.md` 及 `v0.3.0-rc.4`、`v0.4.0-alpha.1`、`v0.4.0-alpha.2`、`v0.4.0-alpha.3` 索引摘要，并对适用项精读：

- `v0.4.0-alpha.1/cordis-event-options/guide.zh.md`：`ctx.on()`/`ctx.once()` 的第三参不再接受布尔简写，需使用 `EventOptions` 对象。实时类型仍为 `{ prepend?: boolean; global?: boolean }`；本插件的监听器早已使用对象，**无需迁移**。
- 其余升级项（agent factory / finish 事件、compaction、credentials、CUA、session 目录与持久化、subagent、工具注册表、timer 服务改名、Agent 创建入口、LLM map 类型声明、workspace files、搜索、输入触发、会话宽度、POSIX 新文件权限等）均不涉及本插件使用的事件、槽位、Web 路由、Windows helper 或设置格式。

### 版本匹配验证

使用安装自带的 `semver@7.8.6`（`dsh-app-boot` 的解析结果与 DSH 匹配代码一致，`includePrerelease: true`），对 `engines.dsh = ">=0.3.0-rc.4 <1.0.0-0"` 断言：

```text
接受：0.3.0-rc.4, 0.3.0, 0.3.9, 0.4.0-alpha.1, 0.4.0-rc.2, 0.4.0, 0.4.9,
      0.5.0-alpha.1, 0.5.0, 0.9.9
拒绝：1.0.0-alpha.1, 1.0.0, 2.0.0
```

以上断言已写入 `test/cordis.integration.mjs`，在 Electron Node 模式下实际执行并通过；它只读安装包和插件 `package.json`，不启动或修改 DSH。

### 与运行结果的关系

实际通过插件管理器安装 `dist/dsh-notification-1.1.0.tgz` 后，worker 从 profile 安装副本启动，三个客户端槽位活跃，真实 `turn/end.completed` 产生第 28 条诊断并成功播放自定义音效；详见 [TEST_REPORT.md](../TEST_REPORT.md) 第 9 节。该运行结果与上述契约证据相互印证。
