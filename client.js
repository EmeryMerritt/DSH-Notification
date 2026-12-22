/* DSH Notification — browser half. Plain React.createElement keeps the bundle
 * dependency-free; the host serves /api/dsh-notification on DSH's own carrier. */
window.__ModuleLoader__.load({
  id: 'dsh-notification',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useRef, useId } = React
    const NS = 'dsh-notification'
    const PANEL_ID = 'dsh-notification'
    const ROUTE = '/api/dsh-notification'
    const ROW_CONFIG_KEY = 'dsh-notification#dsh-notification'

    const EN = {
      sidebarLabel: 'DSH Notification',
      brandName: 'DSH Notification',
      brandSubtitle: 'Even while DSH works in the background or is minimized, get a native Windows reminder when a turn finishes or your confirmation is needed.',
      versionTag: 'v{version}',
      stateOn: 'Notifications active',
      stateOff: 'Notifications paused',
      stateLimited: 'Active · system notifications restricted',
      stateUnknown: 'Status unconfirmed · send a test to verify',
      loading: 'Loading notification settings…',
      loadErrorTitle: 'Settings could not be loaded',
      loadErrorBody: 'The DSH Notification host service did not answer. Make sure the plugin and web carrier are active, then retry.',
      retry: 'Retry',
      masterTitle: 'Master notification switch',
      masterDesc: 'Turning this off stops reminders for completed turns and pending confirmations. The explicit test button below still works.',
      eventsTitle: 'Reminder events',
      eventsDesc: 'Only real DSH events are observed. The plugin never reads or guesses the wording of an AI reply.',
      turnTitle: 'Turn completion notifications',
      turnDesc: 'Notify once when a turn genuinely completes. Aborted, failed, and subagent turns are ignored.',
      confirmTitle: 'User confirmation notifications',
      confirmDesc: 'Notify when a tool requests authorization or a real workflow prompt is waiting for your answer. This outranks completion reminders.',
      soundTitle: 'Reminder sounds',
      soundDesc: 'Three exclusive modes. A custom sound only references a file on your computer; nothing is copied, downloaded, or uploaded.',
      modeDefault: 'Windows default',
      modeDefaultDesc: 'Use the Windows notification sound',
      modeCustom: 'Custom sound',
      modeCustomDesc: 'Play a local MP3 or WAV',
      modeMute: 'Silent',
      modeMuteDesc: 'Visual notifications only',
      pathLabel: 'Local audio file path',
      pathPlaceholder: 'For example: I:\\Music\\reminder.mp3',
      applyPath: 'Apply path',
      pathHelp: 'WAV and MP3 are supported. If the path is unavailable, the Windows default sound is used automatically.',
      clearAudio: 'Clear custom audio reference',
      restoreDefault: 'Restore Windows default notification sound',
      preview: 'Preview',
      previewing: 'Starting preview…',
      stopPreview: 'Stop preview',
      volumeLabel: 'Volume',
      volumeValue: '{n}%',
      audioReady: 'File ready · {format}',
      audioFallback: 'Path unavailable. Windows default sound is currently used instead.',
      audioNotCustom: 'Choose “Custom sound” to enter and preview a local file.',
      reasonPathEmpty: 'No audio path has been entered yet.',
      reasonPathNotFound: 'The file could not be found. Check that the path and drive are available.',
      reasonPathNotAbsolute: 'Enter the full local path, including its drive letter.',
      reasonPathUnsupported: 'Only WAV and MP3 files are supported.',
      reasonPathInvalid: 'The file content is not valid WAV or MP3 audio.',
      reasonPathUnreadable: 'The file cannot be read. Check its permissions and whether it is in use.',
      reasonPathOther: 'The path is invalid or the file is unavailable.',
      visualTitle: 'Notification appearance',
      visualDesc: 'Controls the custom content inside the plugin’s own Windows toast. Windows still identifies the source app.',
      showIconTitle: 'Show notification icon',
      showIconDesc: 'Show a custom icon beside the notification text.',
      characterIconTitle: 'Use the “Big Fat Fish” character icon',
      characterIconDesc: 'On uses the blue-haired whale-maid artwork. Off uses the generic bell for notification content.',
      characterPreviewAlt: 'Blue-haired whale-maid character icon',
      testTitle: 'Test reminder',
      testDesc: 'Send a test notification using the current appearance and sound settings. This checks system permission and audio together.',
      testButton: 'Send test notification',
      testing: 'Sending…',
      footerPrivacy: 'Settings and minimal diagnostics stay on this computer. No audio is bundled, downloaded, or uploaded.',
      saving: 'Saving…',
      saved: 'Applied changes are saved',
      pathNotApplied: 'Path edited — not applied yet',
      saveNotApplied: 'Volume not saved — move the slider or preview to retry',
      pathDirtyHint: 'This path has been edited but not applied. Click “Apply path” before reminders can use it.',
      embeddedLabel: 'Desktop reminders',
      errorTitle: 'Action not completed',
      networkError: 'Cannot reach the DSH Notification service. Check that the plugin is enabled.',
      errInvalidConfig: 'The settings value is invalid. Nothing was changed.',
      errStorage: 'The settings could not be saved. Check that the plugin data directory is writable.',
      errPayload: 'The request was too large or malformed.',
      errInvalidJson: 'The request was not valid JSON.',
      errAudioMissing: 'Enter the full path of an MP3 or WAV file first.',
      errAudioPath: 'Enter a full local path with a drive letter.',
      errAudioUnsupported: 'Only .wav and .mp3 files are supported.',
      errAudioInvalid: 'The file is not valid WAV or MP3 audio, or cannot be decoded.',
      errAudioUnreadable: 'The audio file cannot be read. Check its permissions and whether it is in use.',
      errAudioNotFound: 'The audio file was not found. Check the path and drive.',
      errAudioUnavailable: 'The Windows audio component could not start playback.',
      errGeneric: 'The notification service could not complete the request.',
      testSuccessDefault: 'Test notification sent with the Windows default sound.',
      testSuccessCustom: 'Test notification sent and your custom sound is playing.',
      testSuccessMute: 'Test notification sent in silent mode.',
      testFallback: 'Test notification sent. The custom sound was unavailable, so the Windows default sound was used automatically.',
      previewStarted: 'Preview started ({format}), at volume {n}%.',
      recoveredTitle: 'Settings were recovered',
      recoveredBody: 'The settings file was damaged or contained invalid values. Safe defaults were restored for the affected fields.',
      permissionDisabledTitle: 'Windows notifications are turned off',
      permissionDisabledBody: 'Allow DSH Notification in Windows Settings → System → Notifications, or turn notifications on for this app, then try again.',
      permissionUnavailableTitle: 'Desktop notification service unavailable',
      permissionUnavailableBody: 'The Windows notification worker did not respond. Confirm DSH Desktop is running on Windows and that Windows PowerShell is available. DSH itself keeps working.',
      permissionUnknownTitle: 'System notification status not confirmed',
      permissionUnknownBody: 'Send a test notification to confirm Windows allows DSH Notification to show toasts. DSH itself is unaffected.',
      permissionUnsupportedBody: 'This runtime is not Windows Desktop, so native Windows notifications cannot be sent.',
      footerSource: 'Real DSH events only · native Windows toast',
      rowSummary: 'Reminds you when a turn completes or a real prompt waits for confirmation, even in the background. Configure events, three sound modes, icons, and tests.',
    }

    const ZH = {
      sidebarLabel: 'DSH Notification',
      brandName: 'DSH Notification',
      brandSubtitle: '即使 DSH 正在后台或已最小化，也能在任务完成或需要你确认时收到原生 Windows 桌面提醒。',
      versionTag: 'v{version}',
      stateOn: '通知已启用',
      stateOff: '通知已暂停',
      stateLimited: '已启用 · 系统通知受限',
      stateUnknown: '状态待确认 · 可发送测试验证',
      loading: '正在读取通知设置…',
      loadErrorTitle: '无法读取设置',
      loadErrorBody: 'DSH Notification 宿主服务没有响应。请确认插件已启用且 DSH 网页载体正在运行，然后重试。',
      retry: '重试',
      masterTitle: '总通知开关',
      masterDesc: '关闭后，对话完成和等待确认都不再自动提醒；仍可使用下方的测试按钮手动检查设置。',
      eventsTitle: '提醒事件',
      eventsDesc: '只监听 DSH 的真实事件，不读取、不猜测 AI 回复中的文字或问句。',
      turnTitle: '对话完成通知',
      turnDesc: '一轮工作正常完成时提醒一次；中止、失败和子智能体的轮次不会提醒。',
      confirmTitle: '用户确认通知',
      confirmDesc: '工具请求授权，或真实工作流正在等待你选择、回答时提醒；优先级高于完成提醒。',
      soundTitle: '提醒音效',
      soundDesc: '三种模式互斥。自定义音效只引用你的本地文件，不会复制、下载或上传任何音频。',
      modeDefault: 'Windows 默认通知音',
      modeDefaultDesc: '由 Windows 播放系统通知音',
      modeCustom: '自定义音效',
      modeCustomDesc: '播放本地 MP3 或 WAV 文件',
      modeMute: '静音模式',
      modeMuteDesc: '只发送视觉通知，不播放任何声音',
      pathLabel: '本地音频文件路径',
      pathPlaceholder: '例如：I:\\Music\\提醒音.mp3',
      applyPath: '应用路径',
      pathHelp: '支持 WAV、MP3。路径无效或文件不可用时，会自动回退到 Windows 默认通知音。',
      clearAudio: '清除自定义音频',
      restoreDefault: '恢复 Windows 默认通知音',
      preview: '试听',
      previewing: '正在开始试听…',
      stopPreview: '停止试听',
      volumeLabel: '音量',
      volumeValue: '{n}%',
      audioReady: '文件就绪 · {format}',
      audioFallback: '路径不可用，当前已自动回退到 Windows 默认通知音。',
      audioNotCustom: '选择“自定义音效”后，可填写并试听本地音频文件。',
      reasonPathEmpty: '尚未填写音频文件路径。',
      reasonPathNotFound: '找不到该文件，请检查路径和磁盘是否可用。',
      reasonPathNotAbsolute: '请填写带盘符的完整本地路径。',
      reasonPathUnsupported: '仅支持 WAV 和 MP3 文件。',
      reasonPathInvalid: '文件内容不是有效的 WAV 或 MP3。',
      reasonPathUnreadable: '无法读取该文件，请检查权限或文件是否被占用。',
      reasonPathOther: '路径无效或文件不可用。',
      visualTitle: '通知外观',
      visualDesc: '控制插件自己的 Windows Toast 中显示的内容；通知来源仍由系统标识。',
      showIconTitle: '显示通知图标',
      showIconDesc: '在通知正文旁显示自定义大图标。',
      characterIconTitle: '使用“大肥鱼”角色图标',
      characterIconDesc: '开启时使用蓝发鲸鱼女仆图标；关闭时通知内容改用通用铃铛图标。',
      characterPreviewAlt: '蓝发鲸鱼女仆角色图标',
      testTitle: '测试提醒',
      testDesc: '按当前外观与音效发送一条测试通知，一次检查系统权限和音频是否正常。',
      testButton: '发送测试通知',
      testing: '正在发送…',
      footerPrivacy: '设置和最少量的诊断信息只保存在本机；插件不会打包、下载或上传音频。',
      saving: '正在保存…',
      saved: '已应用的更改已保存',
      pathNotApplied: '路径已编辑，尚未应用',
      saveNotApplied: '音量尚未保存，可重新调整或试听以重试',
      pathDirtyHint: '路径已修改但尚未应用，点击“应用路径”后自动提醒才会使用新文件。',
      embeddedLabel: '桌面提醒',
      errorTitle: '操作未完成',
      networkError: '无法连接 DSH Notification 服务，请确认插件已启用。',
      errInvalidConfig: '设置值无效，未保存任何更改。',
      errStorage: '无法保存设置，请检查插件数据目录是否可写。',
      errPayload: '请求内容过大或格式错误。',
      errInvalidJson: '请求内容不是有效的 JSON。',
      errAudioMissing: '请先填写 MP3 或 WAV 文件的完整路径。',
      errAudioPath: '请填写带盘符的完整本地文件路径。',
      errAudioUnsupported: '仅支持 .wav 和 .mp3 文件。',
      errAudioInvalid: '文件不是有效的 WAV 或 MP3，或无法解码。',
      errAudioUnreadable: '无法读取该音频文件，请检查权限或文件是否被占用。',
      errAudioNotFound: '找不到该音频文件，请检查路径和磁盘。',
      errAudioUnavailable: 'Windows 音频组件无法开始播放。',
      errGeneric: '通知服务暂时无法完成该操作。',
      testSuccessDefault: '测试通知已发送，使用 Windows 默认通知音。',
      testSuccessCustom: '测试通知已发送，正在播放自定义音效。',
      testSuccessMute: '测试通知已发送（静音模式）。',
      testFallback: '测试通知已发送；自定义音效不可用，已自动回退到 Windows 默认通知音。',
      previewStarted: '已开始试听（{format}），当前音量 {n}%。',
      recoveredTitle: '设置已自动恢复',
      recoveredBody: '配置文件曾损坏或包含无效值，受影响的项目已恢复为安全默认值。',
      permissionDisabledTitle: 'Windows 系统通知已关闭',
      permissionDisabledBody: '请在 Windows 设置 → 系统 → 通知中允许 DSH Notification，或打开此应用的通知开关后重试。',
      permissionUnavailableTitle: '桌面通知服务暂不可用',
      permissionUnavailableBody: 'Windows 通知辅助进程没有响应。请确认正在 Windows 桌面版 DSH 中运行，并且 Windows PowerShell 可用；DSH 本体仍可正常使用。',
      permissionUnknownTitle: '尚未确认系统通知状态',
      permissionUnknownBody: '请发送测试通知确认 Windows 是否允许 DSH Notification 显示 Toast；DSH 本体不受影响。',
      permissionUnsupportedBody: '当前运行环境不是 Windows 桌面版，无法发送原生 Windows 通知。',
      footerSource: '仅真实 DSH 事件 · Windows 原生 Toast',
      rowSummary: '在后台或最小化时提醒完成与确认；配置通知事件、三种音效、角色图标与测试。',
    }

    const DICTS = { en: EN, zh: ZH, 'zh-CN': ZH, 'zh-Hans': ZH }
    const ERROR_KEYS = {
      NETWORK_ERROR: 'networkError',
      INVALID_CONFIG: 'errInvalidConfig',
      STORAGE_WRITE_FAILED: 'errStorage',
      INVALID_JSON: 'errInvalidJson',
      PAYLOAD_TOO_LARGE: 'errPayload',
      UNSUPPORTED_MEDIA_TYPE: 'errPayload',
      AUDIO_EMPTY_PATH: 'errAudioMissing',
      AUDIO_NOT_ABSOLUTE: 'errAudioPath',
      AUDIO_INVALID_PATH: 'errAudioPath',
      AUDIO_UNSUPPORTED_EXTENSION: 'errAudioUnsupported',
      AUDIO_INVALID_FORMAT: 'errAudioInvalid',
      AUDIO_DECODE_FAILED: 'errAudioInvalid',
      AUDIO_TOO_SMALL: 'errAudioInvalid',
      AUDIO_OPEN_FAILED: 'errAudioInvalid',
      AUDIO_OPEN_TIMEOUT: 'errAudioInvalid',
      AUDIO_NOT_FOUND: 'errAudioNotFound',
      AUDIO_NOT_A_FILE: 'errAudioNotFound',
      AUDIO_UNREADABLE: 'errAudioUnreadable',
      AUDIO_PLAYER_UNAVAILABLE: 'errAudioUnavailable',
      AUDIO_START_TIMEOUT: 'errAudioUnavailable',
      AUDIO_PLAYBACK_FAILED: 'errAudioUnavailable',
      AUDIO_INIT_FAILED: 'errAudioUnavailable',
      AUDIO_PLATFORM_UNSUPPORTED: 'errAudioUnavailable',
      AUDIO_MANAGER_DISPOSED: 'errAudioUnavailable',
      SYSTEM_NOTIFICATIONS_DISABLED: 'permissionDisabledBody',
      NOTIFICATION_SERVICE_UNAVAILABLE: 'permissionUnavailableBody',
      NOTIFICATION_WORKER_TIMEOUT: 'permissionUnavailableBody',
      NOTIFICATION_WORKER_TIMEOUT_PERMISSION: 'permissionUnavailableBody',
      WORKER_START_FAILED: 'permissionUnavailableBody',
      WORKER_EXITED: 'permissionUnavailableBody',
      WORKER_RESTART_LIMITED: 'permissionUnavailableBody',
      WORKER_DISPOSED: 'permissionUnavailableBody',
      WORKER_START_TIMEOUT: 'permissionUnavailableBody',
      WORKER_INIT_FAILED: 'permissionUnavailableBody',
      WINRT_INIT_FAILED: 'permissionUnavailableBody',
      TOAST_NOTIFIER_INIT_FAILED: 'permissionUnavailableBody',
      TOAST_FAILED: 'errGeneric',
      NOTIFICATION_FAILED: 'errGeneric',
      INTERNAL_ERROR: 'errGeneric',
      DISABLED: 'errGeneric',
      UNKNOWN: 'errGeneric',
    }
    const REASON_KEYS = {
      EMPTY_PATH: 'reasonPathEmpty',
      NOT_ABSOLUTE: 'reasonPathNotAbsolute',
      UNSUPPORTED_EXTENSION: 'reasonPathUnsupported',
      INVALID_FORMAT: 'reasonPathInvalid',
      NOT_FOUND: 'reasonPathNotFound',
      NOT_A_FILE: 'reasonPathNotFound',
      TOO_SMALL: 'reasonPathInvalid',
      UNREADABLE: 'reasonPathUnreadable',
    }
    const SOUND_LABEL = { default: 'modeDefault', custom: 'modeCustom', mute: 'modeMute' }
    const SOUND_MODES = ['default', 'custom', 'mute']

    const CSS = `
      .dshn-page { height: 100%; min-height: 0; overflow-y: auto; box-sizing: border-box; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); font-family: inherit; container-type: inline-size; container-name: dshn; --dshn-success-ink: color-mix(in srgb, var(--dsw-alias-state-success-primary) 62%, var(--dsw-alias-label-primary)); --dshn-warn-ink: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 55%, var(--dsw-alias-label-primary)); --dshn-error-ink: color-mix(in srgb, var(--dsw-alias-state-error-primary) 75%, var(--dsw-alias-label-primary)); --dshn-control-border: color-mix(in srgb, var(--dsw-alias-label-secondary) 78%, var(--dsw-alias-border-l2)); }
      .dshn-page.is-embedded { height: auto; min-height: 0; overflow-y: visible; background: transparent; }
      .dshn-page.is-embedded .dshn-shell { max-width: none; padding: 2px 0 24px; }
      .dshn-page *, .dshn-page *::before, .dshn-page *::after { box-sizing: border-box; }
      .dshn-shell { width: 100%; max-width: 940px; margin: 0 auto; padding: 34px 30px 52px; }
      .dshn-embedded-strip { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin: 0 0 12px; }
      .dshn-embedded-brand { display: inline-flex; align-items: center; gap: 8px; color: var(--dsw-alias-label-secondary); font-size: 12.5px; line-height: 1.4; }
      .dshn-embedded-brand img { width: 30px; height: 30px; object-fit: contain; border-radius: 9px; background: var(--dsw-alias-bg-layer-2); border: 1px solid var(--dsw-alias-border-l1); flex: none; }
      .dshn-embedded-strip .dshn-status { margin-top: 0; }
      .dshn-hero { display: flex; align-items: flex-start; gap: 16px; margin-bottom: 22px; }
      .dshn-avatar { width: 74px; height: 74px; flex: 0 0 74px; object-fit: contain; border-radius: 22px; background: var(--dsw-alias-bg-layer-2); border: 1px solid var(--dsw-alias-border-l1); }
      .dshn-hero-copy { min-width: 0; flex: 1; }
      .dshn-title-line { display: flex; align-items: center; flex-wrap: wrap; gap: 9px; }
      .dshn-title { margin: 0; font-size: 24px; line-height: 1.25; font-weight: 650; letter-spacing: -0.02em; }
      .dshn-version { font-size: 11px; line-height: 1; padding: 4px 7px; border-radius: 999px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); border: 1px solid var(--dsw-alias-border-l1); font-variant-numeric: tabular-nums; }
      .dshn-subtitle { margin: 8px 0 0; color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 1.65; max-width: 620px; }
      .dshn-status { display: inline-flex; align-items: center; gap: 6px; margin-top: 10px; padding: 4px 9px; font-size: 11.5px; line-height: 1.2; border-radius: 999px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); border: 1px solid var(--dsw-alias-border-l1); }
      .dshn-status.is-on { color: var(--dsw-alias-label-primary); border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 32%, var(--dsw-alias-border-l1)); }
      .dshn-status.is-limited { color: var(--dsw-alias-label-primary); border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 36%, var(--dsw-alias-border-l1)); }
      .dshn-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--dsw-alias-label-secondary); flex: none; }
      .dshn-status.is-on .dshn-dot { background: var(--dshn-success-ink); }
      .dshn-status.is-limited .dshn-dot { background: var(--dshn-warn-ink); }
      .dshn-banner { display: flex; gap: 10px; align-items: flex-start; padding: 11px 13px; margin: 0 0 14px; border-radius: 12px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1); font-size: 12.5px; line-height: 1.6; }
      .dshn-banner.is-error { border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 35%, transparent); background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 9%, var(--dsw-alias-bg-layer-1)); }
      .dshn-banner.is-warn { border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 35%, transparent); background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 9%, var(--dsw-alias-bg-layer-1)); }
      .dshn-banner.is-ok { border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 32%, transparent); background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 8%, var(--dsw-alias-bg-layer-1)); }
      .dshn-banner-mark { flex: none; margin-top: 1px; color: var(--dsw-alias-brand-primary); }
      .dshn-banner.is-error .dshn-banner-mark { color: var(--dshn-error-ink); }
      .dshn-banner.is-warn .dshn-banner-mark { color: var(--dshn-warn-ink); }
      .dshn-banner.is-ok .dshn-banner-mark { color: var(--dshn-success-ink); }
      .dshn-banner-copy { min-width: 0; flex: 1; }
      .dshn-banner-title { display: block; font-weight: 600; margin-bottom: 1px; }
      .dshn-card { background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--dsw-alias-border-l1); border-radius: 16px; padding: 19px 20px 17px; margin-bottom: 14px; }
      .dshn-card-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; margin-bottom: 10px; }
      .dshn-card-kicker { display: flex; align-items: center; gap: 8px; margin: 0 0 4px; font-size: 14px; font-weight: 620; letter-spacing: -0.005em; }
      .dshn-kicker-glyph { width: 26px; height: 26px; border-radius: 8px; display: inline-flex; align-items: center; justify-content: center; flex: none; background: color-mix(in srgb, var(--dsw-alias-brand-primary) 11%, transparent); color: var(--dsw-alias-brand-primary); }
      .dshn-card-desc { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 12.5px; line-height: 1.65; }
      .dshn-rows { display: flex; flex-direction: column; }
      .dshn-row { display: flex; align-items: center; gap: 18px; padding: 13px 0; }
      .dshn-row + .dshn-row { border-top: 1px solid var(--dsw-alias-border-l1); }
      .dshn-row:last-child { padding-bottom: 2px; }
      .dshn-row-copy { min-width: 0; flex: 1; }
      .dshn-row-title { display: block; font-size: 13.5px; font-weight: 550; line-height: 1.45; }
      .dshn-row-desc { display: block; margin-top: 2px; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.6; }
      .dshn-switch { position: relative; flex: none; width: 38px; height: 22px; padding: 0; border-radius: 999px; border: 1px solid var(--dshn-control-border); background: color-mix(in srgb, var(--dsw-alias-label-secondary) 13%, var(--dsw-alias-bg-layer-1)); cursor: pointer; transition: background-color .16s ease, border-color .16s ease; }
      .dshn-switch::after { content: ''; position: absolute; width: 16px; height: 16px; top: 2px; left: 2px; border-radius: 50%; background: var(--dsw-alias-bg-base); border: 1px solid var(--dshn-control-border); transition: transform .16s ease, background-color .16s ease; }
      .dshn-switch[aria-checked="true"] { background: var(--dsw-alias-brand-primary); border-color: var(--dsw-alias-brand-primary); }
      .dshn-switch[aria-checked="true"]::after { transform: translateX(16px); background: var(--dsw-alias-bg-layer-1); border-color: transparent; }
      .dshn-switch:focus-visible, .dshn-btn:focus-visible, .dshn-input:focus-visible, .dshn-range:focus-visible, .dshn-mode:focus-within { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
      .dshn-switch:disabled { opacity: .42; cursor: not-allowed; }
      .dshn-modes { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px; margin-top: 14px; }
      .dshn-mode { position: relative; display: flex; align-items: flex-start; gap: 10px; min-width: 0; padding: 13px 12px; border-radius: 12px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-base); cursor: pointer; transition: border-color .15s ease, background-color .15s ease; }
      .dshn-mode:not(.is-disabled):hover { border-color: var(--dsw-alias-border-l2); }
      .dshn-mode.is-selected { border-color: var(--dsw-alias-brand-primary); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 8%, var(--dsw-alias-bg-base)); }
      .dshn-mode.is-disabled { cursor: not-allowed; opacity: .58; }
      .dshn-mode-input { position: absolute; opacity: 0; width: 1px; height: 1px; margin: 0; pointer-events: none; }
      .dshn-mode-icon { width: 30px; height: 30px; flex: none; display: inline-flex; align-items: center; justify-content: center; border-radius: 9px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); }
      .dshn-mode.is-selected .dshn-mode-icon { color: var(--dsw-alias-brand-primary); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, transparent); }
      .dshn-mode-copy { min-width: 0; display: flex; flex-direction: column; gap: 3px; padding-right: 18px; }
      .dshn-mode-title { font-size: 12.5px; font-weight: 600; line-height: 1.45; overflow-wrap: anywhere; }
      .dshn-mode-desc { color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 1.5; }
      .dshn-mode-radio { position: absolute; top: 11px; right: 10px; width: 14px; height: 14px; border-radius: 50%; border: 1.5px solid var(--dshn-control-border); background: var(--dsw-alias-bg-layer-1); }
      .dshn-mode.is-selected .dshn-mode-radio { border-color: var(--dsw-alias-brand-primary); }
      .dshn-mode.is-selected .dshn-mode-radio::after { content: ''; position: absolute; inset: 2px; border-radius: 50%; background: var(--dsw-alias-brand-primary); }
      .dshn-subpanel { margin-top: 13px; padding: 13px 14px; border-radius: 12px; background: var(--dsw-alias-bg-layer-2); border: 1px solid var(--dsw-alias-border-l1); }
      .dshn-field-label { display: block; margin-bottom: 6px; font-size: 12px; font-weight: 550; color: var(--dsw-alias-label-primary); }
      .dshn-path-row { display: flex; gap: 8px; align-items: stretch; }
      .dshn-input { min-width: 0; flex: 1; height: 34px; padding: 0 10px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 9px; color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-base); font: inherit; font-size: 12.5px; font-family: ui-monospace, SFMono-Regular, Consolas, monospace; outline: none; }
      .dshn-input::placeholder { color: var(--dsw-alias-label-secondary); opacity: .75; }
      .dshn-input:focus { border-color: var(--dsw-alias-brand-primary); }
      .dshn-help { margin: 7px 0 0; color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 1.6; }
      .dshn-audio-state { display: flex; align-items: flex-start; gap: 6px; margin-top: 7px; font-size: 11.5px; line-height: 1.55; font-weight: 500; color: var(--dsw-alias-label-secondary); }
      .dshn-audio-state.is-ready, .dshn-audio-state.is-fallback { color: var(--dsw-alias-label-primary); }
      .dshn-audio-state.is-ready svg { color: var(--dshn-success-ink); }
      .dshn-audio-state.is-fallback svg { color: var(--dshn-warn-ink); }
      .dshn-audio-state.is-dirty { color: var(--dsw-alias-label-secondary); }
      .dshn-audio-state.is-dirty svg { color: var(--dsw-alias-brand-primary); }
      .dshn-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 11px; align-items: center; }
      .dshn-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 32px; padding: 0 12px; border-radius: 9px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); font: inherit; font-size: 12px; font-weight: 550; line-height: 1.25; cursor: pointer; white-space: normal; text-align: center; transition: opacity .15s ease, border-color .15s ease; }
      .dshn-btn:hover:not(:disabled) { border-color: var(--dsw-alias-border-l2); }
      .dshn-btn.is-primary { background: var(--dsw-alias-label-primary); color: var(--dsw-alias-bg-base); border-color: var(--dsw-alias-label-primary); }
      .dshn-btn.is-brand { background: var(--dsw-alias-brand-primary); color: var(--dsw-alias-bg-layer-1); border-color: var(--dsw-alias-brand-primary); }
      .dshn-btn.is-quiet { background: transparent; border-color: transparent; color: var(--dsw-alias-label-secondary); padding-inline: 7px; }
      .dshn-btn.is-quiet:hover:not(:disabled) { color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-layer-2); border-color: transparent; }
      .dshn-btn:disabled { opacity: .48; cursor: not-allowed; }
      .dshn-btn-compact { min-height: 34px; flex: none; }
      .dshn-volume { margin-top: 13px; padding-top: 12px; border-top: 1px solid var(--dsw-alias-border-l1); }
      .dshn-volume-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 5px; }
      .dshn-volume-label { font-size: 12px; font-weight: 550; }
      .dshn-volume-value { min-width: 46px; text-align: right; padding: 2px 6px; border-radius: 6px; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); font-size: 11.5px; font-variant-numeric: tabular-nums; font-weight: 600; }
      .dshn-range { display: block; width: 100%; height: 22px; margin: 0; accent-color: var(--dsw-alias-brand-primary); cursor: pointer; }
      .dshn-range:disabled { cursor: not-allowed; opacity: .45; }
      .dshn-visual-preview { display: flex; align-items: center; gap: 10px; margin-top: 12px; padding: 10px 12px; border-radius: 11px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-base); }
      .dshn-visual-preview img { width: 34px; height: 34px; object-fit: contain; border-radius: 10px; background: var(--dsw-alias-bg-layer-2); border: 1px solid var(--dsw-alias-border-l1); flex: none; }
      .dshn-visual-preview.is-off img { opacity: .35; }
      .dshn-preview-copy { min-width: 0; }
      .dshn-preview-title { display: block; font-size: 12px; font-weight: 600; }
      .dshn-preview-desc { display: block; margin-top: 1px; font-size: 11.5px; color: var(--dsw-alias-label-secondary); }
      .dshn-test-row { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--dsw-alias-border-l1); }
      .dshn-test-copy { min-width: 0; }
      .dshn-test-copy .dshn-row-title { font-weight: 600; }
      .dshn-test-row .dshn-btn { flex: none; }
      .dshn-footer { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; margin: 3px 3px 0; color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 1.65; }
      .dshn-footer-side { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
      .dshn-save-state { min-height: 16px; }
      .dshn-loading { min-height: 280px; display: flex; align-items: center; justify-content: center; gap: 9px; color: var(--dsw-alias-label-secondary); font-size: 13px; }
      .dshn-spinner { width: 14px; height: 14px; border-radius: 50%; border: 2px solid var(--dsw-alias-border-l2); border-top-color: var(--dsw-alias-brand-primary); animation: dshn-spin .8s linear infinite; }
      @keyframes dshn-spin { to { transform: rotate(360deg); } }
      @media (prefers-reduced-motion: reduce) { .dshn-spinner { animation: none; } .dshn-switch, .dshn-switch::after, .dshn-mode { transition: none; } }
      @container dshn (max-width: 720px) { .dshn-shell { padding: 24px 16px 40px; } .dshn-page.is-embedded .dshn-shell { padding: 2px 0 20px; } .dshn-path-row { flex-direction: column; } .dshn-path-row .dshn-btn { align-self: flex-start; } .dshn-card { padding: 16px 15px 14px; border-radius: 14px; } .dshn-test-row { align-items: flex-start; flex-direction: column; } .dshn-avatar { width: 60px; height: 60px; flex-basis: 60px; border-radius: 18px; } .dshn-title { font-size: 21px; } .dshn-footer-side { white-space: normal; flex-wrap: wrap; } }
      @container dshn (max-width: 420px) { .dshn-hero { gap: 11px; } .dshn-avatar { width: 50px; height: 50px; flex-basis: 50px; border-radius: 15px; } .dshn-title { font-size: 19px; } .dshn-row { gap: 11px; } }
    `

    function Glyph({ name, size = 16 }) {
      const common = {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
        stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round',
        strokeLinejoin: 'round', 'aria-hidden': true,
      }
      if (name === 'bell') return h('svg', common, [
        h('path', { key: 'a', d: 'M6.5 9.5a5.5 5.5 0 0 1 11 0c0 4.2 1.8 5.5 2.3 6.5H4.2c.5-1 2.3-2.3 2.3-6.5Z' }),
        h('path', { key: 'b', d: 'M9.6 19a2.6 2.6 0 0 0 4.8 0' }),
        h('path', { key: 'c', d: 'M12 2.6v1.3' }),
      ])
      if (name === 'note') return h('svg', common, [
        h('path', { key: 'a', d: 'M9 17.2V5.4l10-2v11.2' }),
        h('ellipse', { key: 'b', cx: 6.7, cy: 17.5, rx: 2.4, ry: 1.9 }),
        h('ellipse', { key: 'c', cx: 16.6, cy: 14.7, rx: 2.4, ry: 1.9 }),
        h('path', { key: 'd', d: 'M9 9l10-2' }),
      ])
      if (name === 'mute') return h('svg', common, [
        h('path', { key: 'a', d: 'M4 9.5h3.2L12 5.8v12.4l-4.8-3.7H4z' }),
        h('path', { key: 'b', d: 'm16 9.5 5 5m0-5-5 5' }),
      ])
      if (name === 'image') return h('svg', common, [
        h('rect', { key: 'a', x: 3.2, y: 4.5, width: 17.6, height: 15, rx: 2.4 }),
        h('circle', { key: 'b', cx: 8.4, cy: 9.6, r: 1.4 }),
        h('path', { key: 'c', d: 'm4 17 5-4.5 4 3.3 2.6-2 4.4 3.6' }),
      ])
      if (name === 'confirm') return h('svg', common, [
        h('circle', { key: 'a', cx: 12, cy: 12, r: 8.7 }),
        h('path', { key: 'b', d: 'm8 12.2 2.7 2.7 5.4-5.6' }),
      ])
      if (name === 'shield') return h('svg', common, [
        h('path', { key: 'a', d: 'M12 3.3 19 6v5.6c0 4.2-2.7 7.2-7 9.1-4.3-1.9-7-4.9-7-9.1V6z' }),
        h('path', { key: 'b', d: 'm8.7 12 2.2 2.2 4.4-4.5' }),
      ])
      if (name === 'alert') return h('svg', common, [
        h('path', { key: 'a', d: 'M12 4.2 21 19.5H3z' }),
        h('path', { key: 'b', d: 'M12 9.6v4.3' }),
        h('path', { key: 'c', d: 'M12 16.8v.2' }),
      ])
      if (name === 'spark') return h('svg', common, [
        h('path', { key: 'a', d: 'm12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z' }),
        h('path', { key: 'b', d: 'm19 16 .7 2.3L22 19l-2.3.7L19 22l-.7-2.3L16 19l2.3-.7z' }),
      ])
      return h('svg', common, h('circle', { cx: 12, cy: 12, r: 7 }))
    }

    function errorFor(code) {
      const error = new Error(code)
      error.code = code
      return error
    }

    async function apiRequest(path, { method = 'GET', body } = {}) {
      const headers = { accept: 'application/json' }
      const init = { method, headers, credentials: 'same-origin', cache: 'no-store' }
      if (method !== 'GET') {
        headers['content-type'] = 'application/json'
        headers['x-dsh-notification'] = '1'
        init.body = JSON.stringify(body ?? {})
      }
      let response
      try {
        response = await fetch(ROUTE + path, init)
      } catch {
        throw errorFor('NETWORK_ERROR')
      }
      let payload = null
      try { payload = await response.json() } catch { /* non-JSON response */ }
      if (!response.ok || !payload || payload.ok === false) {
        const error = new Error(payload?.message || payload?.code || `HTTP_${response.status}`)
        error.code = payload?.code || `HTTP_${response.status}`
        throw error
      }
      return payload
    }

    function useTranslation(ctx) {
      const [revision, setRevision] = useState(0)
      useEffect(() => {
        let unsubscribe
        try { unsubscribe = ctx.locale.subscribe(() => setRevision((value) => value + 1)) } catch { /* optional */ }
        return () => { try { unsubscribe?.() } catch { /* already removed */ } }
      }, [])
      let active = 'zh-CN'
      try { active = ctx.locale.getLocale().active || active } catch { /* fallback */ }
      const local = String(active).toLowerCase().startsWith('zh') ? ZH : EN
      const translate = (key, params) => {
        let value
        try {
          value = ctx.locale.bind(NS)(key, params)
        } catch { /* use local dictionary */ }
        if (typeof value !== 'string' || value === '' || value === key) value = local[key] ?? EN[key] ?? key
        if (params && typeof value === 'string') {
          value = value.replace(/\{(\w+)\}/g, (match, name) => params[name] !== undefined ? String(params[name]) : match)
        }
        return value
      }
      return { t: translate, revision }
    }

    function Switch({ checked, onChange, disabled, label }) {
      return h('button', {
        type: 'button', role: 'switch', className: 'dshn-switch', 'aria-checked': checked === true,
        'aria-label': label, disabled: disabled === true, onClick: () => onChange(!checked),
      })
    }

    function Banner({ tone = 'info', title, children, action }) {
      return h('div', { className: 'dshn-banner is-' + tone, role: tone === 'error' ? 'alert' : 'status' },
        h('span', { className: 'dshn-banner-mark' }, h(Glyph, { name: tone === 'error' || tone === 'warn' ? 'alert' : 'confirm', size: 17 })),
        h('div', { className: 'dshn-banner-copy' },
          title ? h('span', { className: 'dshn-banner-title' }, title) : null,
          h('span', null, children),
          action ? h('div', { style: { marginTop: '8px' } }, action) : null,
        ),
      )
    }

    function Row({ title, description, control }) {
      return h('div', { className: 'dshn-row' },
        h('div', { className: 'dshn-row-copy' },
          h('span', { className: 'dshn-row-title' }, title),
          description ? h('span', { className: 'dshn-row-desc' }, description) : null,
        ),
        control,
      )
    }

    function CardHead({ glyph, title, description, right }) {
      return h('div', { className: 'dshn-card-head' },
        h('div', { style: { minWidth: 0 } },
          h('h2', { className: 'dshn-card-kicker' },
            h('span', { className: 'dshn-kicker-glyph' }, h(Glyph, { name: glyph, size: 15 })),
            title,
          ),
          description ? h('p', { className: 'dshn-card-desc' }, description) : null,
        ),
        right || null,
      )
    }

    function NotificationPanel({ embedded = false } = {}) {
      const ctx = NotificationPanel.dshContext
      const uid = useId().replace(/:/g, '')
      const { t } = useTranslation(ctx)
      const [data, setData] = useState(null)
      const [loading, setLoading] = useState(true)
      const [loadError, setLoadError] = useState(null)
      const [error, setError] = useState(null)
      const [testResult, setTestResult] = useState(null)
      const [pendingCount, setPendingCount] = useState(0)
      const [volumeScheduleTick, setVolumeScheduleTick] = useState(0)
      const [pathDraft, setPathDraft] = useState('')
      const [volumeDraft, setVolumeDraft] = useState(70)
      const [testing, setTesting] = useState(false)
      const [previewing, setPreviewing] = useState(false)
      const [previewPlaying, setPreviewPlaying] = useState(false)

      const mounted = useRef(true)
      const queue = useRef(Promise.resolve())
      const pendingRef = useRef(0)
      const commitRef = useRef(null)
      const dataRef = useRef(null)
      const serverConfigRef = useRef(null)
      const pathDraftRef = useRef('')
      const volumeDraftRef = useRef(70)
      const pathRevision = useRef(0)
      const volumeRevision = useRef(0)
      const pendingPatchesRef = useRef([])
      const mutationSeq = useRef(0)
      const volumeTimerRef = useRef(null)
      const previewTimerRef = useRef(null)
      const stopRequestRef = useRef(Promise.resolve())
      const previewGen = useRef(0)
      const volumeSavePausedRef = useRef(false)

      dataRef.current = data
      pathDraftRef.current = pathDraft
      volumeDraftRef.current = volumeDraft

      const pageClass = 'dshn-page' + (embedded ? ' is-embedded' : '')
      const errorText = (value) => {
        const code = typeof value === 'string' ? value : value?.code
        const key = ERROR_KEYS[code]
        return t(key || 'errGeneric')
      }
      const reasonText = (reason) => t(REASON_KEYS[reason] || 'reasonPathOther')
      const setPathDraftBoth = (next) => { pathDraftRef.current = next; setPathDraft(next) }
      const setVolumeDraftBoth = (next) => { volumeDraftRef.current = next; setVolumeDraft(next) }

      // Overlay later optimistic patches on top of an older server response so
      // an earlier response can never visually undo a newer queued interaction.
      const overlayPending = (config) => {
        let merged = { ...config }
        for (const pending of pendingPatchesRef.current) merged = { ...merged, ...pending.patch }
        return merged
      }
      const applyServerState = (fresh, { keepDrafts = true } = {}) => {
        serverConfigRef.current = { ...fresh.config }
        const next = { version: fresh.version, config: overlayPending(fresh.config), runtime: fresh.runtime }
        dataRef.current = next
        setData(next)
        if (!keepDrafts) {
          pathRevision.current += 1
          volumeRevision.current += 1
          setPathDraftBoth(fresh.config.audioPath)
          setVolumeDraftBoth(fresh.config.volume)
        }
      }
      const optimistic = (patch) => {
        const previous = dataRef.current
        if (!previous) return
        const next = { ...previous, config: { ...previous.config, ...patch } }
        dataRef.current = next
        setData(next)
      }
      const refreshDataOnly = async () => {
        const fresh = await apiRequest('/state')
        if (!mounted.current) return null
        applyServerState(fresh, { keepDrafts: true })
        return fresh
      }

      const loadInitial = async () => {
        setLoading(true)
        setLoadError(null)
        try {
          const fresh = await apiRequest('/state')
          if (!mounted.current) return
          pendingPatchesRef.current = []
          applyServerState(fresh, { keepDrafts: false })
          setLoadError(null)
        } catch (failure) {
          if (mounted.current) setLoadError(failure)
        } finally {
          if (mounted.current) setLoading(false)
        }
      }

      useEffect(() => {
        mounted.current = true
        ;(async () => {
          try {
            const fresh = await apiRequest('/state')
            if (!mounted.current) return
            applyServerState(fresh, { keepDrafts: false })
            setLoadError(null)
          } catch (failure) {
            if (mounted.current) setLoadError(failure)
          } finally {
            if (mounted.current) setLoading(false)
          }
        })()
        return () => {
          mounted.current = false
          if (volumeTimerRef.current) clearTimeout(volumeTimerRef.current)
          if (previewTimerRef.current) clearTimeout(previewTimerRef.current)
        }
      }, [])

      /**
       * Serialize one config patch. Draft fields are only overwritten when the
       * caller's revision token still matches: typing during a slow save is
       * never swallowed or reverted.
       */
      const commitPatch = (patch, { syncPath = false, syncVolume = false, pathVersion = null, volumeVersion = null } = {}) => {
        setError(null)
        mutationSeq.current += 1
        const mutationId = mutationSeq.current
        pendingPatchesRef.current.push({ id: mutationId, patch })
        optimistic(patch)
        pendingRef.current += 1
        setPendingCount(pendingRef.current)
        let committed = false
        const run = async () => {
          try {
            const fresh = await apiRequest('/config', { method: 'POST', body: patch })
            committed = true
            pendingPatchesRef.current = pendingPatchesRef.current.filter((pending) => pending.id !== mutationId)
            if (mounted.current) {
              applyServerState(fresh, { keepDrafts: true })
              if (syncVolume && volumeVersion !== null && volumeRevision.current === volumeVersion) {
                setVolumeDraftBoth(fresh.config.volume)
              }
              if (syncPath && pathVersion !== null && pathRevision.current === pathVersion) {
                setPathDraftBoth(fresh.config.audioPath)
              }
            }
            return fresh
          } catch (failure) {
            pendingPatchesRef.current = pendingPatchesRef.current.filter((pending) => pending.id !== mutationId)
            if (mounted.current) {
              setError(failure)
              try {
                const fresh = await apiRequest('/state')
                if (mounted.current) {
                  applyServerState(fresh, { keepDrafts: true })
                  if (syncVolume && volumeVersion !== null && volumeRevision.current === volumeVersion) {
                    setVolumeDraftBoth(fresh.config.volume)
                  }
                  if (syncPath && pathVersion !== null && pathRevision.current === pathVersion) {
                    setPathDraftBoth(fresh.config.audioPath)
                  }
                }
              } catch { /* keep the last visible state */ }
            }
            throw failure
          } finally {
            pendingRef.current = Math.max(0, pendingRef.current - 1)
            if (mounted.current) {
              setPendingCount(pendingRef.current)
              if (Object.hasOwn(patch, 'volume')) {
                if (!committed) {
                  // Do not spin an offline/failed save in an endless 450 ms
                  // retry loop. A new drag or Preview/Test explicitly retries.
                  volumeSavePausedRef.current = true
                } else if (!pendingPatchesRef.current.some((pending) => Object.hasOwn(pending.patch, 'volume'))) {
                  // A newer slider value may have arrived while this volume
                  // save was in flight. Re-run the scheduling effect once the
                  // last pending volume patch clears, even when the returned
                  // saved value equals data.config.volume.
                  setVolumeScheduleTick((value) => value + 1)
                }
              }
            }
          }
        }
        const next = queue.current.then(run, run)
        queue.current = next.then(() => undefined, () => undefined)
        return next
      }
      commitRef.current = commitPatch

      // Volume is saved after a pause. The revision check above preserves a
      // newer drag if an older response arrives while the slider is moving.
      useEffect(() => {
        if (!data) return undefined
        const savedVolume = serverConfigRef.current ? serverConfigRef.current.volume : data.config.volume
        if (volumeDraft === savedVolume) return undefined
        if (pendingPatchesRef.current.some((pending) => Object.hasOwn(pending.patch, 'volume'))) return undefined
        if (volumeSavePausedRef.current) return undefined
        if (volumeTimerRef.current) clearTimeout(volumeTimerRef.current)
        volumeTimerRef.current = setTimeout(() => {
          volumeTimerRef.current = null
          const token = volumeRevision.current
          commitRef.current?.({ volume: volumeDraftRef.current }, { syncVolume: true, volumeVersion: token })?.catch(() => {})
        }, 450)
        return () => {
          if (volumeTimerRef.current) {
            clearTimeout(volumeTimerRef.current)
            volumeTimerRef.current = null
          }
        }
      }, [volumeDraft, data?.config?.volume, volumeScheduleTick])

      const flushVolumeDraft = async () => {
        if (volumeTimerRef.current) {
          clearTimeout(volumeTimerRef.current)
          volumeTimerRef.current = null
        }
        await queue.current
        const savedVolume = serverConfigRef.current?.volume
        const draft = volumeDraftRef.current
        if (savedVolume !== undefined && draft !== savedVolume) {
          const token = volumeRevision.current
          volumeSavePausedRef.current = false
          await commitRef.current({ volume: draft }, { syncVolume: true, volumeVersion: token })
        }
        await queue.current
      }

      const clearTestFeedback = () => {
        setTestResult((previous) => previous && (previous.kind === 'test' || (previous.kind === 'failure' && previous.source === 'test')) ? null : previous)
      }
      // All host stop calls run through one serial chain. A new preview/test
      // awaits the chain so a late stop can never kill or clear the new audio.
      const enqueueStopRequest = () => {
        const result = (async () => {
          await stopRequestRef.current
          try {
            await apiRequest('/preview/stop', { method: 'POST', body: {} })
            return { ok: true }
          } catch (failure) {
            return { ok: false, error: failure }
          }
        })()
        stopRequestRef.current = result.then(() => undefined)
        return result
      }
      const stopPreviewFeedback = ({ callHost = true } = {}) => {
        previewGen.current += 1
        if (previewTimerRef.current) {
          clearTimeout(previewTimerRef.current)
          previewTimerRef.current = null
        }
        setPreviewPlaying(false)
        setTestResult((previous) => previous && (previous.kind === 'preview' || (previous.kind === 'failure' && previous.source === 'preview')) ? null : previous)
        if (callHost && (previewPlaying || previewing)) {
          void enqueueStopRequest()
        }
      }

      if (loading) {
        return h('div', { className: pageClass }, h('style', null, CSS),
          h('div', { className: 'dshn-shell' }, h('div', { className: 'dshn-loading' },
            h('span', { className: 'dshn-spinner', 'aria-hidden': true }), t('loading'))))
      }

      if (!data || loadError) {
        return h('div', { className: pageClass }, h('style', null, CSS),
          h('div', { className: 'dshn-shell', style: embedded ? undefined : { maxWidth: '600px' } },
            embedded ? null : h('div', { className: 'dshn-hero' },
              h('img', { className: 'dshn-avatar', src: ROUTE + '/assets/notification-fish-128.png', alt: t('characterPreviewAlt') }),
              h('div', { className: 'dshn-hero-copy' },
                h('div', { className: 'dshn-title-line' }, h('h1', { className: 'dshn-title' }, t('brandName'))),
                h('p', { className: 'dshn-subtitle' }, t('loadErrorBody')))),
            h(Banner, { tone: 'error', title: t('loadErrorTitle') }, errorText(loadError),
              h('div', { style: { marginTop: '8px' } },
                h('button', { type: 'button', className: 'dshn-btn is-primary', onClick: () => void loadInitial() }, t('retry')))),
          ))
      }

      const { config, runtime, version } = data
      const saving = pendingCount > 0
      const permission = runtime.notificationPermission
      const systemOk = permission === 'enabled'
      const systemUnknown = permission === 'unknown'
      const formLocked = testing || previewing
      const controlsLocked = formLocked || saving
      const statusClass = !config.enabled ? '' : systemOk ? 'is-on' : systemUnknown ? '' : 'is-limited'
      const statusText = !config.enabled ? t('stateOff') : systemOk ? t('stateOn') : systemUnknown ? t('stateUnknown') : t('stateLimited')
      const audioIconSrc = ROUTE + '/assets/' + (config.useCharacterIcon ? 'notification-fish-64.png' : 'notification-bell-256.png')
      const customSelected = config.soundMode === 'custom'
      const audioValid = runtime.audio?.valid === true
      const savedConfig = serverConfigRef.current || config
      const pathDirty = pathDraft.trim() !== savedConfig.audioPath
      const volumeDirty = volumeDraft !== savedConfig.volume
      const saveStateText = saving ? t('saving') : pathDirty ? t('pathNotApplied') : volumeDirty ? (volumeSavePausedRef.current ? t('saveNotApplied') : t('saving')) : t('saved')
      const pathInvalid = Boolean(error && String(error.code || '').startsWith('AUDIO_'))
      const statusPill = h('div', { className: 'dshn-status ' + statusClass, role: 'status' },
        h('span', { className: 'dshn-dot', 'aria-hidden': true }), statusText)

      const toggle = (key) => {
        const value = !dataRef.current.config[key]
        clearTestFeedback()
        commitPatch({ [key]: value }).catch(() => {})
      }

      const chooseSound = (mode) => {
        if (mode === dataRef.current.config.soundMode) return
        stopPreviewFeedback({ callHost: true })
        clearTestFeedback()
        setError(null)
        commitPatch({ soundMode: mode }).catch(() => {})
      }

      const applyPath = async () => {
        const next = pathDraftRef.current.trim()
        if (next === '') {
          setError(errorFor('AUDIO_EMPTY_PATH'))
          return
        }
        stopPreviewFeedback({ callHost: true })
        clearTestFeedback()
        setError(null)
        const patch = { audioPath: next }
        if (dataRef.current.config.soundMode !== 'custom') patch.soundMode = 'custom'
        const token = pathRevision.current
        setPathDraftBoth(next)
        try { await commitPatch(patch, { syncPath: true, pathVersion: token }) } catch { /* banner already set */ }
      }

      const clearAudio = async () => {
        stopPreviewFeedback({ callHost: true })
        clearTestFeedback()
        setError(null)
        pathRevision.current += 1
        const token = pathRevision.current
        setPathDraftBoth('')
        try { await commitPatch({ audioPath: '', soundMode: 'default' }, { syncPath: true, pathVersion: token }) } catch { /* banner already set */ }
      }

      const restoreDefault = async () => {
        stopPreviewFeedback({ callHost: true })
        clearTestFeedback()
        setError(null)
        try { await commitPatch({ soundMode: 'default' }) } catch { /* banner already set */ }
      }

      const preview = async () => {
        const reference = pathDraftRef.current.trim()
        if (reference === '') {
          setTestResult({ kind: 'failure', source: 'preview', error: errorFor('AUDIO_EMPTY_PATH') })
          return
        }
        stopPreviewFeedback({ callHost: false })
        const generation = previewGen.current
        setPreviewing(true)
        setError(null)
        try {
          // Save the pending slider value first so its delayed save cannot stop
          // the preview it would otherwise race with.
          await flushVolumeDraft()
          await stopRequestRef.current
          if (!mounted.current || previewGen.current !== generation) return
          const result = await apiRequest('/preview', { method: 'POST', body: { audioPath: reference, volume: volumeDraftRef.current } })
          if (!mounted.current || previewGen.current !== generation) return
          setTestResult({ kind: 'preview', source: 'preview', format: String(result.format || '').toUpperCase(), volume: result.volume ?? volumeDraftRef.current })
          setPreviewPlaying(true)
          const durationMs = Number.isFinite(result.durationMs) && result.durationMs > 0 ? result.durationMs : 4000
          previewTimerRef.current = setTimeout(() => {
            previewTimerRef.current = null
            if (!mounted.current || previewGen.current !== generation) return
            setPreviewPlaying(false)
            setTestResult((previous) => previous && previous.kind === 'preview' ? null : previous)
          }, durationMs + 500)
        } catch (failure) {
          if (mounted.current) setTestResult({ kind: 'failure', source: 'preview', error: failure })
        } finally {
          if (mounted.current) setPreviewing(false)
        }
      }

      const stopPreview = async () => {
        const generation = ++previewGen.current
        if (previewTimerRef.current) {
          clearTimeout(previewTimerRef.current)
          previewTimerRef.current = null
        }
        setPreviewPlaying(false)
        const result = await enqueueStopRequest()
        if (!mounted.current || previewGen.current !== generation) return
        if (result.ok) {
          setTestResult((previous) => previous && (previous.kind === 'preview' || (previous.kind === 'failure' && previous.source === 'preview')) ? null : previous)
        } else {
          setTestResult({ kind: 'failure', source: 'preview', error: result.error })
        }
      }

      const sendTest = async () => {
        stopPreviewFeedback({ callHost: false })
        setTesting(true)
        setTestResult(null)
        setError(null)
        try {
          const saved = serverConfigRef.current
          const trimmed = pathDraftRef.current.trim()
          if (trimmed !== saved.audioPath) {
            if (trimmed === '') throw errorFor('AUDIO_EMPTY_PATH')
            const patch = { audioPath: trimmed }
            if (dataRef.current.config.soundMode !== 'custom') patch.soundMode = 'custom'
            const token = pathRevision.current
            setPathDraftBoth(trimmed)
            await commitPatch(patch, { syncPath: true, pathVersion: token })
          }
          await flushVolumeDraft()
          await queue.current
          await stopRequestRef.current
          const result = await apiRequest('/test', { method: 'POST', body: {} })
          await refreshDataOnly().catch(() => {})
          if (mounted.current) setTestResult({ kind: 'test', source: 'test', entry: result.result.entry })
        } catch (failure) {
          if (mounted.current) setTestResult({ kind: 'failure', source: 'test', error: failure })
          // Even a failed test may have discovered that Windows permission is
          // off or the worker died; refresh the hero state before unlocking.
          await refreshDataOnly().catch(() => {})
        } finally {
          if (mounted.current) setTesting(false)
        }
      }

      const bannerForResult = (result) => {
        if (result.kind === 'failure') return h(Banner, { tone: 'error', title: t('errorTitle') }, errorText(result.error))
        if (result.kind === 'preview') return h(Banner, { tone: 'ok' }, t('previewStarted', { format: result.format || 'AUDIO', n: result.volume }))
        if (result.kind === 'test') {
          const entry = result.entry || {}
          let text = t('testSuccessMute')
          let tone = 'ok'
          if (entry.soundMode === 'default') text = entry.fallback ? t('testFallback') : t('testSuccessDefault')
          else if (entry.soundMode === 'custom') text = t('testSuccessCustom')
          if (entry.fallback) tone = 'warn'
          return h(Banner, { tone }, text)
        }
        return null
      }
      const audioResultNode = testResult && (testResult.kind === 'preview' || testResult.source === 'preview') ? bannerForResult(testResult) : null
      const testResultNode = testResult && (testResult.kind === 'test' || testResult.source === 'test') ? bannerForResult(testResult) : null

      let audioNode = null
      if (customSelected) {
        let audioStatus = null
        if (pathDirty) {
          audioStatus = h('div', { className: 'dshn-audio-state is-dirty' },
            h(Glyph, { name: 'alert', size: 14 }),
            h('span', null, t('pathDirtyHint')))
        } else if (audioValid) {
          audioStatus = h('div', { className: 'dshn-audio-state is-ready' },
            h(Glyph, { name: 'confirm', size: 14 }),
            h('span', null, t('audioReady', { format: String(runtime.audio?.format || '').toUpperCase() })))
        } else if (runtime.fallbackToDefault) {
          audioStatus = h('div', { className: 'dshn-audio-state is-fallback' },
            h(Glyph, { name: 'alert', size: 14 }),
            h('span', null, t('audioFallback') + ' ' + reasonText(runtime.audio?.reason)))
        }
        audioNode = h('div', { className: 'dshn-subpanel' },
          h('form', { onSubmit: (event) => { event.preventDefault(); void applyPath() } },
            h('label', { className: 'dshn-field-label', htmlFor: 'dshn-path-' + uid }, t('pathLabel')),
            h('div', { className: 'dshn-path-row' },
              h('input', {
                id: 'dshn-path-' + uid, className: 'dshn-input', type: 'text', value: pathDraft,
                placeholder: t('pathPlaceholder'), spellCheck: false, autoComplete: 'off', autoCapitalize: 'off',
                disabled: formLocked,
                'aria-invalid': pathInvalid ? true : undefined,
                'aria-describedby': 'dshn-path-help-' + uid + (pathInvalid ? ' dshn-error-' + uid : ''),
                onChange: (event) => {
                  const next = event.target.value
                  pathRevision.current += 1
                  setPathDraftBoth(next)
                  setError(null)
                  stopPreviewFeedback({ callHost: true })
                  clearTestFeedback()
                },
              }),
              h('button', { type: 'submit', className: 'dshn-btn is-brand dshn-btn-compact', disabled: controlsLocked }, t('applyPath')),
            ),
            h('p', { className: 'dshn-help', id: 'dshn-path-help-' + uid }, t('pathHelp')),
          ),
          audioStatus,
          h('div', { className: 'dshn-actions' },
            h('button', {
              type: 'button', className: 'dshn-btn',
              disabled: previewing || testing || (!previewPlaying && pathDraft.trim() === ''),
              onClick: () => { if (previewPlaying) void stopPreview(); else void preview() },
            },
              h(Glyph, { name: 'note', size: 14 }),
              previewing ? t('previewing') : previewPlaying ? t('stopPreview') : t('preview')),
            h('button', { type: 'button', className: 'dshn-btn', disabled: controlsLocked, onClick: () => void restoreDefault() }, t('restoreDefault')),
            h('button', { type: 'button', className: 'dshn-btn is-quiet', disabled: controlsLocked || (config.audioPath === '' && pathDraft === ''), onClick: () => void clearAudio() }, t('clearAudio')),
          ),
          audioResultNode ? h('div', { style: { marginTop: '11px' } }, audioResultNode) : null,
          h('div', { className: 'dshn-volume' },
            h('div', { className: 'dshn-volume-head' },
              h('label', { className: 'dshn-volume-label', htmlFor: 'dshn-volume-' + uid }, t('volumeLabel')),
              h('output', { className: 'dshn-volume-value', htmlFor: 'dshn-volume-' + uid }, t('volumeValue', { n: volumeDraft })),
            ),
            h('input', {
              id: 'dshn-volume-' + uid, className: 'dshn-range', type: 'range', min: 0, max: 100, step: 1,
              value: volumeDraft, disabled: formLocked,
              'aria-label': t('volumeLabel'), 'aria-valuetext': t('volumeValue', { n: volumeDraft }),
              onChange: (event) => {
                const next = Math.max(0, Math.min(100, Number(event.target.value) || 0))
                volumeRevision.current += 1
                volumeSavePausedRef.current = false
                setVolumeDraftBoth(next)
                setError(null)
                stopPreviewFeedback({ callHost: true })
                clearTestFeedback()
              },
            }),
          ),
        )
      } else {
        audioNode = h('div', { className: 'dshn-subpanel' },
          h('div', { className: 'dshn-audio-state' }, h(Glyph, { name: 'note', size: 14 }), h('span', null, t('audioNotCustom'))))
      }

      const permissionBanners = [
        runtime.settingsRecovered ? h(Banner, { key: 'recovered', tone: 'warn', title: t('recoveredTitle') }, t('recoveredBody')) : null,
        permission === 'disabled'
          ? h(Banner, { key: 'disabled', tone: 'warn', title: t('permissionDisabledTitle') }, t('permissionDisabledBody'))
          : permission === 'unavailable'
            ? h(Banner, { key: 'unavailable', tone: 'warn', title: t('permissionUnavailableTitle') }, t('permissionUnavailableBody'))
            : permission === 'unknown'
              ? h(Banner, { key: 'unknown', tone: 'info', title: t('permissionUnknownTitle') }, t('permissionUnknownBody'))
              : permission === 'unsupported'
                ? h(Banner, { key: 'unsupported', tone: 'warn' }, t('permissionUnsupportedBody'))
                : null,
      ]

      return h('div', { className: pageClass }, h('style', null, CSS),
        h('div', { className: 'dshn-shell' },
          embedded
            ? h('div', { className: 'dshn-embedded-strip' },
                h('span', { className: 'dshn-embedded-brand' },
                  h('img', { src: ROUTE + '/assets/notification-fish-64.png', alt: '' }),
                  t('embeddedLabel')),
                statusPill)
            : h('header', { className: 'dshn-hero' },
                h('img', { className: 'dshn-avatar', src: ROUTE + '/assets/notification-fish-128.png', alt: t('characterPreviewAlt') }),
                h('div', { className: 'dshn-hero-copy' },
                  h('div', { className: 'dshn-title-line' },
                    h('h1', { className: 'dshn-title' }, t('brandName')),
                    h('span', { className: 'dshn-version' }, t('versionTag', { version })),
                  ),
                  h('p', { className: 'dshn-subtitle' }, t('brandSubtitle')),
                  statusPill,
                ),
              ),

          error ? h('div', { id: 'dshn-error-' + uid }, h(Banner, { tone: 'error', title: t('errorTitle') }, errorText(error))) : null,
          permissionBanners,

          h('section', { className: 'dshn-card', 'aria-labelledby': 'dshn-master-' + uid },
            h('div', { className: 'dshn-card-head' },
              h('div', { style: { minWidth: 0 } },
                h('h2', { className: 'dshn-card-kicker', id: 'dshn-master-' + uid },
                  h('span', { className: 'dshn-kicker-glyph' }, h(Glyph, { name: 'bell', size: 15 })),
                  t('masterTitle')),
                h('p', { className: 'dshn-card-desc' }, t('masterDesc')),
              ),
              h(Switch, { checked: config.enabled, label: t('masterTitle'), onChange: () => toggle('enabled'), disabled: controlsLocked }),
            ),
          ),

          h('section', { className: 'dshn-card', 'aria-label': t('eventsTitle') },
            h(CardHead, { glyph: 'spark', title: t('eventsTitle'), description: t('eventsDesc') }),
            h('div', { className: 'dshn-rows' },
              h(Row, {
                title: t('turnTitle'), description: t('turnDesc'),
                control: h(Switch, { checked: config.notifyTurn, label: t('turnTitle'), onChange: () => toggle('notifyTurn'), disabled: !config.enabled || controlsLocked }),
              }),
              h(Row, {
                title: t('confirmTitle'), description: t('confirmDesc'),
                control: h(Switch, { checked: config.notifyConfirm, label: t('confirmTitle'), onChange: () => toggle('notifyConfirm'), disabled: !config.enabled || controlsLocked }),
              }),
            ),
          ),

          h('section', { className: 'dshn-card', 'aria-label': t('soundTitle') },
            h(CardHead, { glyph: 'note', title: t('soundTitle'), description: t('soundDesc') }),
            h('div', { className: 'dshn-modes', role: 'radiogroup', 'aria-label': t('soundTitle') },
              SOUND_MODES.map((mode) => h('label', {
                key: mode,
                className: 'dshn-mode' + (config.soundMode === mode ? ' is-selected' : '') + (controlsLocked ? ' is-disabled' : ''),
              },
                h('input', {
                  className: 'dshn-mode-input', type: 'radio', name: 'dshn-sound-' + uid,
                  value: mode, checked: config.soundMode === mode, disabled: controlsLocked,
                  onChange: () => chooseSound(mode),
                }),
                h('span', { className: 'dshn-mode-icon' }, h(Glyph, { name: mode === 'default' ? 'bell' : mode === 'custom' ? 'note' : 'mute', size: 17 })),
                h('span', { className: 'dshn-mode-copy' },
                  h('span', { className: 'dshn-mode-title' }, t(SOUND_LABEL[mode])),
                  h('span', { className: 'dshn-mode-desc' }, t(mode === 'default' ? 'modeDefaultDesc' : mode === 'custom' ? 'modeCustomDesc' : 'modeMuteDesc')),
                ),
                h('span', { className: 'dshn-mode-radio', 'aria-hidden': true }),
              )),
            ),
            audioNode,
          ),

          h('section', { className: 'dshn-card', 'aria-label': t('visualTitle') },
            h(CardHead, { glyph: 'image', title: t('visualTitle'), description: t('visualDesc') }),
            h('div', { className: 'dshn-rows' },
              h(Row, {
                title: t('showIconTitle'), description: t('showIconDesc'),
                control: h(Switch, { checked: config.showIcon, label: t('showIconTitle'), onChange: () => toggle('showIcon'), disabled: controlsLocked }),
              }),
              h(Row, {
                title: t('characterIconTitle'), description: t('characterIconDesc'),
                control: h(Switch, { checked: config.useCharacterIcon, label: t('characterIconTitle'), onChange: () => toggle('useCharacterIcon'), disabled: !config.showIcon || controlsLocked }),
              }),
            ),
            h('div', { className: 'dshn-visual-preview' + (config.showIcon ? '' : ' is-off') },
              h('img', { src: audioIconSrc, alt: config.useCharacterIcon ? t('characterPreviewAlt') : '' }),
              h('div', { className: 'dshn-preview-copy' },
                h('span', { className: 'dshn-preview-title' }, t('testTitle')),
                h('span', { className: 'dshn-preview-desc' }, config.showIcon ? (config.useCharacterIcon ? t('characterIconTitle') : t('characterIconDesc')) : t('showIconDesc')),
              ),
            ),
            h('div', { className: 'dshn-test-row' },
              h('div', { className: 'dshn-test-copy' },
                h('span', { className: 'dshn-row-title' }, t('testDesc')),
              ),
              h('button', { type: 'button', className: 'dshn-btn is-primary', disabled: testing || previewing, onClick: () => void sendTest() },
                h(Glyph, { name: 'bell', size: 15 }), testing ? t('testing') : t('testButton')),
            ),
            testResultNode ? h('div', { style: { marginTop: '11px' } }, testResultNode) : null,
          ),

          h('footer', { className: 'dshn-footer' },
            h('span', null, t('footerPrivacy')),
            h('span', { className: 'dshn-footer-side' },
              h('span', { className: 'dshn-save-state', role: 'status' }, saveStateText),
              h('span', { 'aria-hidden': true }, '·'),
              h('span', null, t('footerSource')),
            ),
          ),
        ),
      )
    }

    function SidebarIcon(props) {
      const [failed, setFailed] = useState(false)
      const size = Math.max(14, Math.min(28, Number(props?.size) || 18))
      if (failed) return h('span', { style: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: size, height: size } }, h(Glyph, { name: 'bell', size: size - 2 }))
      return h('img', {
        src: ROUTE + '/assets/notification-fish-64.png', width: size, height: size, alt: '',
        'aria-hidden': true, draggable: false, onError: () => setFailed(true),
        style: { display: 'block', objectFit: 'contain', borderRadius: Math.max(4, Math.round(size / 5)), background: 'var(--dsw-alias-bg-layer-2)' },
      })
    }

    // DSH renders plugins.row.config twice: once as `summary` inside the row's
    // description paragraph and once as `page` in the detail body. The summary
    // must stay inline text; only the page variant mounts the settings UI.
    function RowConfigView(props) {
      const ctx = RowConfigView.dshContext
      const { t } = useTranslation(ctx)
      if (props?.view === 'summary') return h('span', null, t('rowSummary'))
      return h(NotificationPanel, { embedded: true })
    }

    function register(ctx, name, options, component) {
      ctx.slots.inject(name, () => ctx.slots.register({ name, ...options }, component))
    }

    return {
      name: NS,
      inject: ['slots', 'locale'],
      apply(ctx) {
        NotificationPanel.dshContext = ctx
        RowConfigView.dshContext = ctx
        for (const locale of ['en', 'zh', 'zh-CN', 'zh-Hans']) {
          try {
            ctx.effect(() => ctx.locale.register(NS, locale, DICTS[locale]))
          } catch { /* local dictionary remains available */ }
        }
        const label = () => 'DSH Notification'
        register(ctx, 'sidebar.panellist', { id: PANEL_ID, order: 40, label, locale: NS }, SidebarIcon)
        register(ctx, 'main', { key: PANEL_ID, locale: NS }, NotificationPanel)
        // DSH's plugin row configuration page: key is <package name>#<row id>.
        register(ctx, 'plugins.row.config', { key: ROW_CONFIG_KEY }, RowConfigView)
      },
    }
  },
})
