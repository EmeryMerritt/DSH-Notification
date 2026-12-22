import { spawn } from 'node:child_process'
import { open, stat } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'

const MAX_PATH_LENGTH = 4096
const HEADER_BYTES = 16 * 1024

function invalid(reason) {
  return { valid: false, reason, format: null, size: null }
}

function looksLikeMp3(buffer) {
  if (buffer.length >= 3 && buffer.toString('ascii', 0, 3) === 'ID3') return true
  for (let i = 0; i + 3 < buffer.length && i < 8192; i++) {
    if (buffer[i] !== 0xff) continue
    const b1 = buffer[i + 1]
    const b2 = buffer[i + 2]
    if ((b1 & 0xe0) !== 0xe0) continue
    if ((b1 & 0x18) === 0x08) continue // reserved MPEG version
    if ((b1 & 0x06) === 0x00) continue // reserved layer
    if ((b2 & 0xf0) === 0xf0) continue // invalid bitrate index
    if ((b2 & 0x0c) === 0x0c) continue // reserved sample rate
    return true
  }
  return false
}

/**
 * Check the user's reference without copying or modifying the audio. Reading
 * only a bounded header also catches renamed non-audio files early.
 */
export async function validateAudioReference(reference) {
  const raw = typeof reference === 'string' ? reference.trim() : ''
  if (raw === '') return invalid('EMPTY_PATH')
  if (raw.length > MAX_PATH_LENGTH || /[\u0000-\u001f]/.test(raw)) return invalid('INVALID_PATH')
  if (!path.isAbsolute(raw)) return invalid('NOT_ABSOLUTE')
  const ext = path.extname(raw).toLowerCase()
  if (ext !== '.wav' && ext !== '.mp3') return invalid('UNSUPPORTED_EXTENSION')
  let info
  try {
    info = await stat(raw)
  } catch (error) {
    return invalid(error?.code === 'ENOENT' || error?.code === 'ENOTDIR' ? 'NOT_FOUND' : 'UNREADABLE')
  }
  if (!info.isFile()) return invalid('NOT_A_FILE')
  if (info.size < 12) return invalid('TOO_SMALL')
  let handle
  let buffer
  try {
    handle = await open(raw, 'r')
    buffer = Buffer.alloc(Math.min(HEADER_BYTES, info.size))
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0)
    buffer = buffer.subarray(0, bytesRead)
  } catch {
    return invalid('UNREADABLE')
  } finally {
    try { await handle?.close() } catch { /* already closed */ }
  }
  if (ext === '.wav') {
    if (buffer.length < 12 || buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WAVE') {
      return invalid('INVALID_FORMAT')
    }
    return { valid: true, reason: null, format: 'wav', size: info.size }
  }
  if (!looksLikeMp3(buffer)) return invalid('INVALID_FORMAT')
  return { valid: true, reason: null, format: 'mp3', size: info.size }
}

export function resolveWindowsPowerShell(env = process.env) {
  if (typeof env.DSH_NOTIFICATION_POWERSHELL === 'string' && env.DSH_NOTIFICATION_POWERSHELL.trim() !== '') {
    return env.DSH_NOTIFICATION_POWERSHELL.trim()
  }
  const systemRoot = env.SystemRoot || env.WINDIR || 'C:\\Windows'
  const candidate = path.join(systemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
  return existsSync(candidate) ? candidate : 'powershell.exe'
}

/**
 * Runs one non-blocking playback per reference in a hidden Windows PowerShell
 * STA process using the built-in WPF MediaPlayer. The plugin never bundles,
 * downloads, copies, or uploads audio.
 */
export class AudioManager {
  constructor({ helperPath, logger = null, powershellPath = resolveWindowsPowerShell(), startTimeoutMs = 3500, platform = process.platform }) {
    this.helperPath = helperPath
    this.logger = logger
    this.powershellPath = powershellPath
    this.startTimeoutMs = startTimeoutMs
    this.platform = platform
    this.current = null
    this.disposed = false
    this.sequence = 0
  }

  validate(reference) {
    return validateAudioReference(reference)
  }

  /**
   * Stop the current helper, then start the referenced file. Resolves once
   * the decoder reports that playback opened (or with a bounded failure code).
   * Playback then continues off the Host event loop until it ends or is stopped.
   */
  play(reference, volume = 70, { signal } = {}) {
    if (this.disposed) return Promise.resolve({ ok: false, error: 'AUDIO_MANAGER_DISPOSED' })
    if (this.platform !== 'win32') return Promise.resolve({ ok: false, error: 'AUDIO_PLATFORM_UNSUPPORTED' })
    if (signal?.aborted) return Promise.resolve({ ok: false, error: 'PREEMPTED' })
    this.stop()
    const numericVolume = Math.max(0, Math.min(100, Number.isFinite(Number(volume)) ? Math.round(Number(volume)) : 70))
    const format = path.extname(reference).toLowerCase().slice(1)
    return new Promise((resolve) => {
      this.sequence += 1
      const token = this.sequence
      let settled = false
      let stdoutBuffer = ''
      let child
      let startTimer = null

      const cleanupAbort = () => {
        if (signal) signal.removeEventListener('abort', onAbort)
      }
      const settle = (result) => {
        if (settled) return
        settled = true
        if (startTimer) clearTimeout(startTimer)
        cleanupAbort()
        if (!result.ok && child) {
          try { child.kill() } catch { /* already gone */ }
        }
        resolve(result)
      }
      const onAbort = () => {
        settle({ ok: false, error: 'PREEMPTED' })
      }

      try {
        child = spawn(this.powershellPath, [
          '-NoLogo', '-NoProfile', '-NonInteractive', '-STA', '-ExecutionPolicy', 'Bypass',
          '-File', this.helperPath, '-Path', reference, '-Volume', String(numericVolume),
        ], { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true })
      } catch {
        resolve({ ok: false, error: 'AUDIO_PLAYER_UNAVAILABLE' })
        return
      }
      this.current = { child, token }
      if (signal) signal.addEventListener('abort', onAbort, { once: true })
      child.stdout?.on('error', () => {})
      child.stdin?.on('error', () => {})
      startTimer = setTimeout(() => settle({ ok: false, error: 'AUDIO_START_TIMEOUT' }), this.startTimeoutMs)

      child.on('error', () => settle({ ok: false, error: 'AUDIO_PLAYER_UNAVAILABLE' }))
      child.on('exit', () => {
        if (this.current?.token === token) this.current = null
        if (!settled) settle({ ok: false, error: 'AUDIO_PLAYBACK_FAILED' })
      })
      child.stdout?.on('data', (chunk) => {
        stdoutBuffer += chunk.toString('utf8')
        if (stdoutBuffer.length > 64 * 1024) stdoutBuffer = ''
        let newline
        while ((newline = stdoutBuffer.indexOf('\n')) !== -1) {
          const line = stdoutBuffer.slice(0, newline).trim()
          stdoutBuffer = stdoutBuffer.slice(newline + 1)
          if (line === '') continue
          let event
          try { event = JSON.parse(line) } catch { continue }
          if (event.event === 'opened') {
            settle({
              ok: true,
              format: typeof event.format === 'string' && event.format !== '' ? event.format : format,
              durationMs: Number.isFinite(event.durationMs) ? event.durationMs : null,
              volume: Number.isFinite(event.volume) ? event.volume : numericVolume / 100,
            })
          } else if (event.event === 'ended') {
            settle({ ok: true, format, durationMs: null, volume: numericVolume / 100 })
          } else if (event.event === 'error') {
            settle({ ok: false, error: typeof event.code === 'string' && /^[A-Z_]+$/.test(event.code) ? `AUDIO_${event.code}` : 'AUDIO_PLAYBACK_FAILED' })
          }
        }
      })
    })
  }

  stop() {
    const current = this.current
    this.current = null
    if (current?.child) {
      try { current.child.kill() } catch { /* already gone */ }
    }
  }

  dispose() {
    this.disposed = true
    this.stop()
  }
}
