import { spawn } from 'node:child_process'

function errorCode(error, fallback) {
  const message = error instanceof Error ? error.message : ''
  return /^[A-Z][A-Z0-9_]+$/.test(message) ? message : fallback
}

/**
 * Keeps one hidden Windows PowerShell/WinRT process alive for the lifetime of
 * the Host plugin. The ToastNotifier and AppUserModelID registration are
 * initialized once per worker start, not once per notification.
 */
export class NotificationWorker {
  constructor({
    scriptPath,
    powershellPath,
    appUserModelId,
    displayName,
    registrationIconPath,
    logger = null,
    requestTimeoutMs = 6000,
    startTimeoutMs = 10000,
    platform = process.platform,
  }) {
    this.scriptPath = scriptPath
    this.powershellPath = powershellPath
    this.appUserModelId = appUserModelId
    this.displayName = displayName
    this.registrationIconPath = registrationIconPath
    this.logger = logger
    this.requestTimeoutMs = requestTimeoutMs
    this.startTimeoutMs = startTimeoutMs
    this.platform = platform
    this.child = null
    this.state = 'idle' // idle | starting | ready | unavailable | stopped
    this.setting = null
    this.registered = false
    this.startPromise = null
    this.pending = new Map()
    this.stdoutBuffer = ''
    this.sequence = 0
    this.restartTimes = []
    this.disposed = false
  }

  isSupported() {
    return this.platform === 'win32'
  }

  /**
   * Start or reuse the one notification worker. Concurrent callers share the
   * same startup promise. Only crashes create a new process, within a bounded
   * restart budget per minute.
   */
  ensureStarted() {
    if (this.disposed) return Promise.reject(new Error('WORKER_DISPOSED'))
    if (!this.isSupported()) return Promise.reject(new Error('WORKER_UNSUPPORTED'))
    if (this.child && this.startPromise && (this.state === 'ready' || this.state === 'starting')) {
      return this.startPromise
    }
    const now = Date.now()
    this.restartTimes = this.restartTimes.filter((time) => now - time < 60000)
    if (this.restartTimes.length >= 4) {
      this.state = 'unavailable'
      return Promise.reject(new Error('WORKER_RESTART_LIMITED'))
    }
    this.restartTimes.push(now)
    this.state = 'starting'
    this.setting = null
    this.registered = false
    this.stdoutBuffer = ''

    this.startPromise = new Promise((resolve, reject) => {
      let ready = false
      let finished = false
      let startTimer = null
      const failStart = (code) => {
        if (finished) return
        finished = true
        if (startTimer) clearTimeout(startTimer)
        reject(new Error(code))
      }
      let child
      try {
        child = spawn(this.powershellPath, [
          '-NoLogo', '-NoProfile', '-NonInteractive', '-STA', '-ExecutionPolicy', 'Bypass',
          '-File', this.scriptPath,
          '-AppId', this.appUserModelId,
          '-DisplayName', this.displayName,
          '-IconPath', this.registrationIconPath,
        ], { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true })
      } catch {
        this.state = 'unavailable'
        this.startPromise = null
        failStart('WORKER_START_FAILED')
        return
      }
      this.child = child
      child.stdin?.on('error', () => {})
      child.stdout?.on('error', () => {})
      child.on('error', () => {
        if (this.child === child) {
          this.child = null
          this.state = 'unavailable'
        }
        failStart('WORKER_START_FAILED')
        this.rejectPending('WORKER_EXITED')
        if (this.startPromise) this.startPromise = null
      })
      child.on('exit', () => {
        if (this.child === child) {
          this.child = null
          if (!this.disposed) this.state = 'unavailable'
        }
        failStart('WORKER_EXITED')
        this.rejectPending('WORKER_EXITED')
        if (!ready) this.startPromise = null
      })
      startTimer = setTimeout(() => {
        try { child.kill() } catch { /* already gone */ }
        if (this.child === child) {
          this.child = null
          this.state = 'unavailable'
        }
        failStart('WORKER_START_TIMEOUT')
      }, this.startTimeoutMs)

      child.stdout?.on('data', (chunk) => {
        this.stdoutBuffer += chunk.toString('utf8')
        if (this.stdoutBuffer.length > 256 * 1024) this.stdoutBuffer = ''
        let newline
        while ((newline = this.stdoutBuffer.indexOf('\n')) !== -1) {
          const line = this.stdoutBuffer.slice(0, newline).trim()
          this.stdoutBuffer = this.stdoutBuffer.slice(newline + 1)
          if (line === '') continue
          let message
          try { message = JSON.parse(line) } catch { continue }
          if (message.type === 'ready') {
            ready = true
            this.state = 'ready'
            this.setting = typeof message.setting === 'string' ? message.setting : 'Unknown'
            this.registered = message.registered === true
            if (startTimer) clearTimeout(startTimer)
            finished = true
            resolve()
          } else if (message.type === 'fatal') {
            const code = typeof message.message === 'string' && /^[A-Z_]+$/.test(message.message)
              ? message.message
              : 'WORKER_INIT_FAILED'
            failStart(code)
          } else if (message.type === 'response') {
            const waiting = this.pending.get(String(message.id))
            if (!waiting) continue
            this.pending.delete(String(message.id))
            clearTimeout(waiting.timer)
            waiting.resolve(message)
          }
        }
      })
    })
    // Avoid an unhandled rejection when startup is only initiated eagerly.
    this.startPromise.catch(() => {})
    return this.startPromise
  }

  rejectPending(code) {
    for (const [id, waiting] of this.pending) {
      clearTimeout(waiting.timer)
      waiting.resolve({ ok: false, error: code })
      this.pending.delete(id)
    }
  }

  async call(command, payload = {}, timeoutMs = this.requestTimeoutMs) {
    if (this.disposed) return { ok: false, error: 'WORKER_DISPOSED' }
    try {
      await this.ensureStarted()
    } catch (error) {
      return { ok: false, error: errorCode(error, 'NOTIFICATION_SERVICE_UNAVAILABLE') }
    }
    const child = this.child
    if (!child || this.state !== 'ready') return { ok: false, error: 'NOTIFICATION_SERVICE_UNAVAILABLE' }
    this.sequence += 1
    const id = `${process.pid}-${this.sequence}`
    return await new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.pending.delete(id)
        resolve({ ok: false, error: 'NOTIFICATION_WORKER_TIMEOUT' })
        // A wedged worker cannot make progress; let the next caller restart it.
        if (this.child === child) {
          try { child.kill() } catch { /* already gone */ }
        }
      }, timeoutMs)
      this.pending.set(id, {
        timer,
        resolve: (message) => {
          const result = { ...message }
          delete result.type
          delete result.id
          resolve(result)
        },
      })
      try {
        child.stdin.write(JSON.stringify({ id, cmd: command, ...payload }) + '\n', 'utf8')
      } catch {
        clearTimeout(timer)
        this.pending.delete(id)
        resolve({ ok: false, error: 'NOTIFICATION_SERVICE_UNAVAILABLE' })
      }
    })
  }

  notify(payload) {
    return this.call('notify', payload, this.requestTimeoutMs)
  }

  status() {
    return this.call('status', {}, Math.min(this.requestTimeoutMs, 2500))
  }

  dispose() {
    this.disposed = true
    const child = this.child
    this.child = null
    this.state = 'stopped'
    this.startPromise = null
    this.rejectPending('WORKER_DISPOSED')
    if (child) {
      try { child.stdin?.end() } catch { /* already closed */ }
      try { child.kill() } catch { /* already gone */ }
    }
  }
}
