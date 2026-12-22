import { createHash } from 'node:crypto'
import { appendFile, mkdir, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { NOTIFICATION_MESSAGES, NOTIFICATION_PRIORITY } from '../constants.js'

const RECENT_DEDUPE_MS = 8000
const MAX_DIAGNOSTICS_BYTES = 256 * 1024

/**
 * Arbitrates visual notifications and sound. Confirmation jobs outrank
 * completion jobs; a confirmation that arrives while an earlier job is still
 * preparing audio preempts that job and lets it retry afterwards.
 */
export class NotificationManager {
  constructor({
    settings,
    audio,
    worker,
    logger = null,
    characterIconPath,
    genericIconPath,
    diagnosticsFile = null,
  }) {
    this.settings = settings
    this.audio = audio
    this.worker = worker
    this.logger = logger
    this.characterIconPath = characterIconPath
    this.genericIconPath = genericIconPath
    this.diagnosticsFile = diagnosticsFile
    this.queue = []
    this.active = null
    this.recent = new Map()
    this.history = []
    this.sequence = 0
    this.disposed = false
    this.diagChain = Promise.resolve()
  }

  start() {
    return this.worker.ensureStarted().catch(() => {
      this.warn('NOTIFICATION_WORKER_UNAVAILABLE')
    })
  }

  async runtimeState() {
    const config = this.settings.get()
    let validation
    try {
      validation = await this.audio.validate(config.audioPath)
    } catch {
      validation = { valid: false, reason: 'UNREADABLE', format: null, size: null }
    }
    const effectiveSound = config.soundMode === 'custom' && !validation.valid ? 'default' : config.soundMode
    let notificationSupported = this.worker.isSupported()
    let notificationPermission = notificationSupported ? 'unavailable' : 'unsupported'
    let notificationSetting = null
    if (notificationSupported) {
      const status = await this.worker.status()
      if (status?.ok) {
        notificationSetting = typeof status.setting === 'string' ? status.setting : 'Unknown'
        notificationPermission = notificationSetting === 'Enabled'
          ? 'enabled'
          : notificationSetting.startsWith('Disabled') ? 'disabled' : 'unknown'
      }
    }
    return {
      effectiveSound,
      fallbackToDefault: config.soundMode === 'custom' && !validation.valid,
      audio: validation,
      notificationSupported,
      notificationPermission,
      notificationSetting,
      notificationWorker: this.worker.state,
      workerRegistered: this.worker.registered === true,
      lastNotification: this.history.length > 0 ? { ...this.history[this.history.length - 1] } : null,
      settingsRecovered: this.settings.recovered === true,
      settingsIssues: [...(this.settings.issues ?? [])],
    }
  }

  /**
   * Queue a notification. Resolves with the diagnostic entry, or a skipped
   * marker when duplicate or disposed. Never throws for notification failures.
   */
  notify(job) {
    if (this.disposed) return Promise.resolve({ skipped: true, reason: 'DISPOSED', entry: null })
    if (!job || !Object.hasOwn(NOTIFICATION_MESSAGES, job.kind)) {
      return Promise.resolve({ skipped: true, reason: 'UNKNOWN_KIND', entry: null })
    }
    if (typeof job.dedupeKey === 'string' && job.dedupeKey !== '') {
      const now = Date.now()
      for (const [key, time] of this.recent) {
        if (now - time > RECENT_DEDUPE_MS) this.recent.delete(key)
      }
      if (this.recent.has(job.dedupeKey)) {
        return Promise.resolve({ skipped: true, reason: 'DUPLICATE', entry: null })
      }
      this.recent.set(job.dedupeKey, now)
    }
    this.sequence += 1
    return new Promise((resolve) => {
      const item = {
        id: this.sequence,
        kind: job.kind,
        priority: Number.isFinite(job.priority) ? job.priority : NOTIFICATION_PRIORITY[job.kind],
        dedupeKey: typeof job.dedupeKey === 'string' ? job.dedupeKey : null,
        resolve,
        settled: false,
        stage: 'queued',
        abort: null,
        preemptRequested: false,
      }
      this.queue.push(item)
      if (this.active && item.priority > this.active.priority && this.active.stage === 'preparing' && !this.active.preemptRequested) {
        this.active.preemptRequested = true
        this.active.abort?.abort()
      }
      this.pump()
    })
  }

  settleItem(item, result) {
    if (item.settled) return
    item.settled = true
    item.abort = null
    item.resolve(result)
  }

  pump() {
    if (this.active || this.disposed) return
    if (this.queue.length === 0) return
    this.queue.sort((a, b) => b.priority - a.priority || a.id - b.id)
    const item = this.queue.shift()
    this.active = item
    item.stage = 'preparing'
    item.abort = new AbortController()
    let processing
    try {
      processing = this.process(item)
    } catch {
      processing = Promise.reject(new Error('NOTIFICATION_PROCESSING_FAILED'))
    }
    processing
      .then((result) => {
        if (result?.requeued) {
          if (this.disposed) {
            this.settleItem(item, { skipped: true, reason: 'DISPOSED', entry: null })
          } else {
            item.stage = 'queued'
            item.preemptRequested = false
            item.abort = null
            this.queue.push(item)
          }
        } else {
          this.settleItem(item, result ?? { skipped: true, reason: 'NO_RESULT', entry: null })
        }
      })
      .catch(() => {
        this.warn('NOTIFICATION_PROCESSING_FAILED')
        this.settleItem(item, {
          skipped: false,
          reason: 'INTERNAL_ERROR',
          entry: null,
          error: 'INTERNAL_ERROR',
        })
      })
      .finally(() => {
        if (this.active === item) this.active = null
        this.pump()
      })
  }

  async process(item) {
    const config = this.settings.get()
    if (item.kind !== 'test') {
      const allowedByKind = item.kind === 'turn' ? config.notifyTurn : config.notifyConfirm
      if (!config.enabled || !allowedByKind) {
        return { skipped: true, reason: 'DISABLED', entry: null }
      }
    }
    const message = NOTIFICATION_MESSAGES[item.kind]
    let actualSound = config.soundMode
    let fallback = false
    let fallbackReason = null
    let played = false

    if (actualSound === 'custom') {
      let validation
      try {
        validation = await this.audio.validate(config.audioPath)
      } catch {
        validation = { valid: false, reason: 'UNREADABLE' }
      }
      if (item.preemptRequested) return { requeued: true }
      if (!validation.valid) {
        actualSound = 'default'
        fallback = true
        fallbackReason = validation.reason || 'INVALID_AUDIO'
      } else {
        let playback
        try {
          playback = await this.audio.play(config.audioPath, config.volume, { signal: item.abort.signal })
        } catch {
          playback = { ok: false, error: 'AUDIO_PLAYBACK_FAILED' }
        }
        if (item.preemptRequested || playback?.error === 'PREEMPTED') return { requeued: true }
        if (playback?.ok) {
          actualSound = 'custom'
          played = true
        } else {
          actualSound = 'default'
          fallback = true
          fallbackReason = playback?.error || 'AUDIO_PLAYBACK_FAILED'
          this.audio.stop()
        }
      }
    }

    if (item.preemptRequested) return { requeued: true }
    item.stage = 'showing'
    const silent = actualSound !== 'default'
    const iconPath = config.showIcon
      ? (config.useCharacterIcon ? this.characterIconPath : this.genericIconPath)
      : ''
    const tagSource = item.dedupeKey || `${item.kind}:${item.id}:${Date.now()}`
    const tag = createHash('sha1').update(tagSource).digest('hex').slice(0, 16)
    let response
    try {
      response = await this.worker.notify({
        title: message.title,
        body: message.body,
        showIcon: config.showIcon === true,
        iconPath,
        silent,
        tag,
      })
    } catch {
      response = { ok: false, error: 'NOTIFICATION_SERVICE_UNAVAILABLE' }
    }

    let toast = 'failed'
    let reason = null
    if (response?.ok === true) {
      toast = 'shown'
    } else if (response?.code === 'SYSTEM_NOTIFICATIONS_DISABLED') {
      toast = 'disabled'
      reason = 'SYSTEM_NOTIFICATIONS_DISABLED'
    } else {
      reason = typeof response?.code === 'string' ? response.code
        : typeof response?.error === 'string' ? response.error
          : 'NOTIFICATION_FAILED'
    }
    const entry = {
      time: Date.now(),
      kind: item.kind,
      ok: toast === 'shown',
      toast,
      reason,
      soundMode: actualSound,
      soundPlayed: played,
      fallback,
      fallbackReason,
    }
    this.recordDiagnostic(entry)
    return { skipped: false, entry, worker: response ?? null }
  }

  recordDiagnostic(entry) {
    this.history.push(entry)
    if (this.history.length > 50) this.history.shift()
    if (!this.diagnosticsFile) return
    // The diagnostic record intentionally contains no title, body, path, tag,
    // session id, or arbitrary exception text.
    this.diagChain = this.diagChain.then(async () => {
      await mkdir(path.dirname(this.diagnosticsFile), { recursive: true })
      let size = 0
      try { size = (await stat(this.diagnosticsFile)).size } catch { /* first write */ }
      if (size > MAX_DIAGNOSTICS_BYTES) await writeFile(this.diagnosticsFile, '', 'utf8')
      await appendFile(this.diagnosticsFile, JSON.stringify(entry) + '\n', 'utf8')
    }).catch(() => {
      this.warn('DIAGNOSTICS_WRITE_FAILED')
    })
  }

  flushDiagnostics() {
    return this.diagChain.catch(() => {})
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    if (this.active?.stage === 'preparing') {
      this.active.preemptRequested = true
      this.active.abort?.abort()
    }
    for (const item of this.queue.splice(0)) {
      this.settleItem(item, { skipped: true, reason: 'DISPOSED', entry: null })
    }
    this.audio.stop()
  }

  warn(code) {
    try {
      this.logger?.warn?.(`[dsh-notification] ${code}`)
    } catch {
      // No logging failure can break notification delivery.
    }
  }
}
