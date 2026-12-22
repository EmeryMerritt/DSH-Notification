import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { DEFAULT_CONFIG } from '../src/config.js'
import { NOTIFICATION_MESSAGES as MESSAGES } from '../src/constants.js'
import { NotificationManager } from '../src/host/notification-manager.js'
import { makeTempDir, removeTempDir, waitFor } from './helpers.mjs'

class FakeAudio {
  constructor(result = { valid: true, reason: null, format: 'mp3', size: 16000 }) {
    this.result = result
    this.playCalls = []
    this.validateCalls = []
    this.stopCalls = 0
    this.onPlay = null
  }
  async validate(reference) {
    this.validateCalls.push(reference)
    return typeof this.result === 'function' ? this.result(reference) : { ...this.result }
  }
  play(reference, volume, { signal } = {}) {
    this.playCalls.push({ reference, volume })
    if (this.onPlay) return this.onPlay(reference, volume, signal, this.playCalls.length)
    return Promise.resolve({ ok: true, format: 'mp3', durationMs: 600, volume: volume / 100 })
  }
  stop() { this.stopCalls++ }
}

class FakeWorker {
  constructor() {
    this.notifyCalls = []
    this.notifyResult = { ok: true, setting: 'Enabled' }
    this.statusResult = { ok: true, setting: 'Enabled' }
    this.state = 'ready'
    this.registered = true
    this.starts = 0
  }
  isSupported() { return true }
  async ensureStarted() { this.starts++ }
  async status() { return { ...this.statusResult } }
  async notify(payload) {
    this.notifyCalls.push(payload)
    return typeof this.notifyResult === 'function' ? this.notifyResult(payload) : { ...this.notifyResult }
  }
}

function makeHarness({ config = {}, audioResult, worker, diagnosticsFile = null } = {}) {
  const settings = {
    config: { ...DEFAULT_CONFIG, ...config },
    get() { return { ...this.config } },
    recovered: false,
    issues: [],
  }
  const audio = new FakeAudio(audioResult)
  const fakeWorker = worker || new FakeWorker()
  const manager = new NotificationManager({
    settings,
    audio,
    worker: fakeWorker,
    logger: null,
    characterIconPath: 'C:\\fixture\\fish.png',
    genericIconPath: 'C:\\fixture\\bell.png',
    diagnosticsFile,
  })
  return { settings, audio, worker: fakeWorker, manager }
}

test('runtime state reports effective fallback and Windows permission', async () => {
  const h = makeHarness({ config: { soundMode: 'custom', audioPath: 'Z:\\missing.mp3' }, audioResult: { valid: false, reason: 'NOT_FOUND' } })
  const runtime = await h.manager.runtimeState()
  assert.equal(runtime.effectiveSound, 'default')
  assert.equal(runtime.fallbackToDefault, true)
  assert.equal(runtime.notificationPermission, 'enabled')
  assert.equal(runtime.notificationSupported, true)
  assert.equal(runtime.audio.reason, 'NOT_FOUND')
  h.worker.statusResult = { ok: true, setting: 'DisabledForUser' }
  assert.equal((await h.manager.runtimeState()).notificationPermission, 'disabled')
  h.worker.statusResult = { ok: false, error: 'NOTIFICATION_WORKER_TIMEOUT' }
  assert.equal((await h.manager.runtimeState()).notificationPermission, 'unavailable')
  h.worker.statusResult = { ok: true, setting: 'Unknown' }
  assert.equal((await h.manager.runtimeState()).notificationPermission, 'unknown')
})

test('default mode uses Windows sound, no custom playback, fixed copy and chosen icon', async () => {
  const h = makeHarness()
  const result = await h.manager.notify({ kind: 'turn' })
  assert.equal(result.skipped, false)
  assert.equal(h.audio.playCalls.length, 0)
  assert.equal(h.worker.notifyCalls.length, 1)
  const payload = h.worker.notifyCalls[0]
  assert.equal(payload.title, 'DSH · 任务完成')
  assert.equal(payload.body, '本轮工作已经完成，等待你的下一步指令。')
  assert.equal(payload.silent, false)
  assert.equal(payload.showIcon, true)
  assert.equal(payload.iconPath, 'C:\\fixture\\fish.png')
  assert.match(payload.tag, /^[a-f0-9]{16}$/)
  const entry = result.entry
  assert.equal(entry.ok, true)
  assert.equal(entry.toast, 'shown')
  assert.equal(entry.kind, 'turn')
  assert.equal(entry.soundMode, 'default')
  assert.equal(entry.soundPlayed, false)
  assert.equal(entry.fallback, false)
  assert.deepEqual(Object.keys(entry).sort(), [
    'fallback', 'fallbackReason', 'kind', 'ok', 'reason', 'soundMode', 'soundPlayed', 'time', 'toast',
  ])
})

test('custom mode plays the reference itself and silences the Toast default', async () => {
  const h = makeHarness({ config: { soundMode: 'custom', audioPath: 'I:\\Music\\tone.mp3', volume: 42 } })
  const result = await h.manager.notify({ kind: 'confirm' })
  assert.equal(h.audio.playCalls.length, 1)
  assert.deepEqual(h.audio.playCalls[0], { reference: 'I:\\Music\\tone.mp3', volume: 42 })
  assert.equal(h.worker.notifyCalls[0].silent, true)
  assert.equal(h.worker.notifyCalls[0].title, 'DSH · 等待确认')
  assert.equal(h.worker.notifyCalls[0].body, '当前任务需要你的确认才能继续执行。')
  assert.equal(result.entry.soundMode, 'custom')
  assert.equal(result.entry.soundPlayed, true)
  assert.equal(result.entry.fallback, false)
})

test('mute mode sends visual only and never touches the audio player', async () => {
  const h = makeHarness({ config: { soundMode: 'mute' } })
  const result = await h.manager.notify({ kind: 'turn' })
  assert.equal(h.worker.notifyCalls[0].silent, true)
  assert.equal(h.audio.playCalls.length, 0)
  assert.equal(result.entry.soundMode, 'mute')
  assert.equal(result.entry.soundPlayed, false)
})

test('invalid custom path and decoder failure both fall back to the Windows default', async () => {
  const invalid = makeHarness({ config: { soundMode: 'custom', audioPath: 'Z:\\missing.mp3' }, audioResult: { valid: false, reason: 'NOT_FOUND' } })
  const first = await invalid.manager.notify({ kind: 'turn' })
  assert.equal(invalid.audio.playCalls.length, 0)
  assert.equal(invalid.worker.notifyCalls[0].silent, false)
  assert.equal(first.entry.soundMode, 'default')
  assert.equal(first.entry.fallback, true)
  assert.equal(first.entry.fallbackReason, 'NOT_FOUND')

  const decoder = makeHarness({ config: { soundMode: 'custom', audioPath: 'I:\\broken.mp3' } })
  decoder.audio.onPlay = async () => ({ ok: false, error: 'AUDIO_DECODE_FAILED' })
  const second = await decoder.manager.notify({ kind: 'confirm' })
  assert.equal(decoder.worker.notifyCalls[0].silent, false)
  assert.equal(second.entry.soundMode, 'default')
  assert.equal(second.entry.fallback, true)
  assert.equal(second.entry.fallbackReason, 'AUDIO_DECODE_FAILED')
  assert.equal(second.entry.soundPlayed, false)
  assert.ok(decoder.audio.stopCalls >= 1)
})

test('icon switches and disabled events are honored; explicit test bypasses switches', async () => {
  const h = makeHarness({ config: { enabled: false } })
  assert.equal((await h.manager.notify({ kind: 'turn' })).skipped, true)
  assert.equal((await h.manager.notify({ kind: 'confirm' })).skipped, true)
  assert.equal(h.worker.notifyCalls.length, 0)
  const explicit = await h.manager.notify({ kind: 'test' })
  assert.equal(explicit.skipped, false)
  assert.equal(explicit.entry.kind, 'test')
  assert.equal(h.worker.notifyCalls.length, 1)
  assert.equal(h.worker.notifyCalls[0].title, MESSAGES.test.title)
  assert.equal(h.worker.notifyCalls[0].body, MESSAGES.test.body)

  h.settings.config = { ...DEFAULT_CONFIG, notifyTurn: false, showIcon: false }
  assert.equal((await h.manager.notify({ kind: 'turn' })).skipped, true)
  assert.equal((await h.manager.notify({ kind: 'confirm' })).entry.ok, true)
  assert.equal(h.worker.notifyCalls.at(-1).showIcon, false)
  assert.equal(h.worker.notifyCalls.at(-1).iconPath, '')

  h.settings.config = { ...DEFAULT_CONFIG, showIcon: true, useCharacterIcon: false }
  await h.manager.notify({ kind: 'turn' })
  assert.equal(h.worker.notifyCalls.at(-1).iconPath, 'C:\\fixture\\bell.png')
})

test('system-disabled and service-unavailable results are recorded without throwing', async () => {
  const h = makeHarness()
  h.worker.notifyResult = { ok: false, code: 'SYSTEM_NOTIFICATIONS_DISABLED', setting: 'DisabledForUser' }
  const disabled = await h.manager.notify({ kind: 'turn' })
  assert.equal(disabled.entry.ok, false)
  assert.equal(disabled.entry.toast, 'disabled')
  assert.equal(disabled.entry.reason, 'SYSTEM_NOTIFICATIONS_DISABLED')
  h.worker.notifyResult = { ok: false, error: 'NOTIFICATION_SERVICE_UNAVAILABLE' }
  const failed = await h.manager.notify({ kind: 'confirm' })
  assert.equal(failed.entry.toast, 'failed')
  assert.equal(failed.entry.reason, 'NOTIFICATION_SERVICE_UNAVAILABLE')
})

test('confirmation preempts a completion that is still preparing custom audio', async () => {
  const h = makeHarness({ config: { soundMode: 'custom', audioPath: 'I:\\Music\\tone.wav' } })
  h.audio.onPlay = (reference, volume, signal, count) => {
    if (count === 1) {
      return new Promise((resolve) => {
        signal.addEventListener('abort', () => resolve({ ok: false, error: 'PREEMPTED' }), { once: true })
      })
    }
    return Promise.resolve({ ok: true, format: 'wav', durationMs: 500, volume: volume / 100 })
  }
  const turn = h.manager.notify({ kind: 'turn' })
  await waitFor(() => h.audio.playCalls.length === 1)
  const confirm = h.manager.notify({ kind: 'confirm' })
  const confirmResult = await confirm
  const turnResult = await turn
  assert.equal(h.worker.notifyCalls.length, 2)
  assert.equal(h.worker.notifyCalls[0].title, 'DSH · 等待确认')
  assert.equal(h.worker.notifyCalls[1].title, 'DSH · 任务完成')
  assert.equal(confirmResult.entry.kind, 'confirm')
  assert.equal(turnResult.entry.kind, 'turn')
  assert.equal(h.audio.playCalls.length, 3)
})

test('manager-level dedupe blocks the same key and diagnostics contain no sensitive fields', async () => {
  const dir = await makeTempDir('diag-')
  try {
    const diagnosticsFile = path.join(dir, 'diagnostics.jsonl')
    const h = makeHarness({
      config: { soundMode: 'custom', audioPath: 'I:\\Private\\licensed-track.mp3' },
      diagnosticsFile,
    })
    const first = await h.manager.notify({ kind: 'confirm', dedupeKey: 'call:same' })
    const second = await h.manager.notify({ kind: 'confirm', dedupeKey: 'call:same' })
    assert.equal(first.entry.kind, 'confirm')
    assert.equal(second.skipped, true)
    assert.equal(second.reason, 'DUPLICATE')
    assert.equal(h.worker.notifyCalls.length, 1)
    await h.manager.flushDiagnostics()
    const record = JSON.parse((await readFile(diagnosticsFile, 'utf8')).trim())
    assert.equal(record.kind, 'confirm')
    assert.equal(record.soundMode, 'custom')
    assert.equal('title' in record, false)
    assert.equal('body' in record, false)
    assert.equal('path' in record, false)
    assert.equal('audioPath' in record, false)
    const raw = JSON.stringify(record)
    assert.equal(raw.includes('Private'), false)
    assert.equal(raw.includes('DSH ·'), false)
    assert.equal(h.manager.history.length, 1)
  } finally {
    await removeTempDir(dir)
  }
})
