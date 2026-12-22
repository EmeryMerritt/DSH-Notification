import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { ConfigError, DEFAULT_CONFIG, normalizeStoredConfig, validatePatch } from '../config.js'

const RETRYABLE_RENAME_CODES = new Set(['EPERM', 'EBUSY', 'EACCES'])
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Owns the plugin settings file. Mutations are serialized, validated, written
 * to a sibling temp file and atomically renamed; memory changes only after the
 * durable write succeeds. No settings are placed in the DSH profile patch.
 */
export class SettingsManager {
  constructor({ file, logger = null }) {
    this.file = file
    this.logger = logger
    this.config = { ...DEFAULT_CONFIG }
    this.issues = []
    this.recovered = false
    this.loaded = false
    this.queue = Promise.resolve()
  }

  async load() {
    this.issues = []
    this.recovered = false
    let text
    try {
      text = await readFile(this.file, 'utf8')
    } catch (error) {
      if (error?.code === 'ENOENT') {
        this.config = { ...DEFAULT_CONFIG }
        this.loaded = true
        return this.snapshot()
      }
      this.issues = ['READ_FAILED']
      this.recovered = true
      this.config = { ...DEFAULT_CONFIG }
      this.loaded = true
      this.warn('SETTINGS_READ_FAILED')
      return this.snapshot()
    }
    let raw
    try {
      raw = JSON.parse(text)
    } catch {
      const backup = `${this.file}.corrupt-${Date.now()}.bak`
      try {
        await rename(this.file, backup)
      } catch {
        // The defaults still win for this process even if a locked file cannot be moved.
      }
      this.config = { ...DEFAULT_CONFIG }
      this.issues = ['CORRUPT_FILE']
      this.recovered = true
      this.loaded = true
      this.warn('SETTINGS_CORRUPT_RECOVERED')
      return this.snapshot()
    }
    const normalized = normalizeStoredConfig(raw)
    this.config = normalized.config
    this.issues = normalized.issues
    this.recovered = normalized.issues.length > 0
    this.loaded = true
    if (normalized.issues.length > 0) this.warn('SETTINGS_VALUES_NORMALIZED')
    return this.snapshot()
  }

  snapshot() {
    return {
      config: { ...this.config },
      issues: [...this.issues],
      recovered: this.recovered,
    }
  }

  get() {
    return { ...this.config }
  }

  /**
   * Apply a partial patch. Returns the complete new config after it is on disk.
   * Rejections never alter in-memory state.
   */
  update(patch) {
    const run = async () => {
      const next = validatePatch(this.config, patch)
      await this.writeAtomic(next)
      this.config = next
      return { ...next }
    }
    const pending = this.queue.then(run, run)
    this.queue = pending.then(() => undefined, () => undefined)
    return pending
  }

  async writeAtomic(config) {
    await mkdir(path.dirname(this.file), { recursive: true })
    const document = JSON.stringify({ schemaVersion: 1, ...config }, null, 2) + '\n'
    const temp = `${this.file}.${process.pid}.${Date.now()}.tmp`
    try {
      await writeFile(temp, document, 'utf8')
      let lastError
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          await rename(temp, this.file)
          return
        } catch (error) {
          lastError = error
          if (!RETRYABLE_RENAME_CODES.has(error?.code)) break
          await sleep(25 * (attempt + 1))
        }
      }
      const wrapped = new ConfigError('The notification settings could not be saved.')
      wrapped.code = 'STORAGE_WRITE_FAILED'
      wrapped.statusCode = 500
      wrapped.cause = lastError
      throw wrapped
    } catch (error) {
      if (error instanceof ConfigError) throw error
      const wrapped = new ConfigError('The notification settings could not be saved.')
      wrapped.code = 'STORAGE_WRITE_FAILED'
      wrapped.statusCode = 500
      wrapped.cause = error
      throw wrapped
    }
  }

  warn(code) {
    try {
      this.logger?.warn?.(`[dsh-notification] ${code}`)
    } catch {
      // Logging must never break settings recovery.
    }
  }
}
