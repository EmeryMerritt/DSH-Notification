import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { ROUTE_PREFIX, VERSION } from '../src/constants.js'
import { SettingsManager } from '../src/host/settings-manager.js'
import { createApiHandler } from '../src/host/http-api.js'
import { makeTempDir, removeTempDir } from './helpers.mjs'

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))

test('authenticated API carrier: state, persistence, preview/test, assets, and request guards', async () => {
  const dir = await makeTempDir('api-')
  const settings = new SettingsManager({ file: path.join(dir, 'settings.json') })
  await settings.load()
  const audio = {
    stopCalls: 0,
    playCalls: [],
    async validate(reference) {
      if (reference.includes('missing')) return { valid: false, reason: 'NOT_FOUND', format: null, size: null }
      if (reference.toLowerCase().endsWith('.wav') || reference.toLowerCase().endsWith('.mp3')) {
        return { valid: true, reason: null, format: reference.split('.').at(-1).toLowerCase(), size: 4096 }
      }
      return { valid: false, reason: 'UNSUPPORTED_EXTENSION', format: null, size: null }
    },
    async play(reference, volume) {
      this.playCalls.push({ reference, volume })
      return { ok: true, format: reference.split('.').at(-1).toLowerCase(), durationMs: 700, volume: volume / 100 }
    },
    stop() { this.stopCalls++ },
  }
  const manager = {
    tests: [],
    outcome: { skipped: false, entry: { time: 1, kind: 'test', ok: true, toast: 'shown', reason: null, soundMode: 'default', soundPlayed: false, fallback: false, fallbackReason: null } },
    async runtimeState() {
      const config = settings.get()
      const validation = await audio.validate(config.audioPath)
      return {
        effectiveSound: config.soundMode === 'custom' && !validation.valid ? 'default' : config.soundMode,
        fallbackToDefault: config.soundMode === 'custom' && !validation.valid,
        audio: validation,
        notificationPermission: 'enabled',
        notificationSupported: true,
        notificationWorker: 'ready',
        lastNotification: null,
        settingsRecovered: settings.recovered,
        settingsIssues: settings.issues,
      }
    },
    async notify(job) {
      this.tests.push(job)
      return this.outcome
    },
  }
  const api = createApiHandler({ settings, audio, notificationManager: manager, assetsDir: path.join(root, 'assets') })
  const server = http.createServer(api.handler)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const origin = `http://127.0.0.1:${server.address().port}`
  const base = origin + ROUTE_PREFIX
  const jsonRequest = async (suffix, { method = 'GET', body, clientHeader = true, contentType = 'application/json' } = {}) => {
    const headers = { accept: 'application/json' }
    const init = { method, headers }
    if (body !== undefined) {
      if (contentType !== null) headers['content-type'] = contentType
      if (clientHeader) headers['x-dsh-notification'] = '1'
      init.body = typeof body === 'string' ? body : JSON.stringify(body)
    }
    const response = await fetch(base + suffix, init)
    const text = await response.text()
    let payload = null
    try { payload = JSON.parse(text) } catch { payload = text }
    return { status: response.status, payload, headers: response.headers }
  }

  try {
    const initial = await jsonRequest('/state')
    assert.equal(initial.status, 200)
    assert.equal(initial.payload.ok, true)
    assert.equal(initial.payload.version, VERSION)
    assert.equal(initial.payload.config.enabled, true)
    assert.equal(initial.payload.config.volume, 70)
    assert.equal(initial.payload.runtime.notificationPermission, 'enabled')
    assert.equal(initial.headers.get('cache-control'), 'no-store')

    // Guard checks for writes.
    assert.equal((await jsonRequest('/config', { method: 'POST', body: { volume: 30 }, clientHeader: false })).status, 403)
    assert.equal((await jsonRequest('/config', { method: 'POST', body: JSON.stringify({ volume: 30 }), contentType: 'text/plain' })).status, 415)
    assert.equal((await jsonRequest('/config', { method: 'POST', body: '{not json' })).payload.code, 'INVALID_JSON')
    assert.equal((await jsonRequest('/config', { method: 'POST', body: { unknown: 1 } })).payload.code, 'INVALID_CONFIG')

    // Persisted mutation and immediate runtime reflection.
    const saved = await jsonRequest('/config', { method: 'POST', body: { volume: 55, notifyTurn: false, soundMode: 'custom', audioPath: 'I:\\Music\\mine.mp3' } })
    assert.equal(saved.status, 200)
    assert.equal(saved.payload.saved, true)
    assert.equal(saved.payload.config.volume, 55)
    assert.equal(saved.payload.config.notifyTurn, false)
    assert.equal(saved.payload.runtime.effectiveSound, 'custom')
    assert.ok(audio.stopCalls >= 1)
    const reloaded = new SettingsManager({ file: settings.file })
    await reloaded.load()
    assert.equal(reloaded.get().volume, 55)
    assert.equal(reloaded.get().audioPath, 'I:\\Music\\mine.mp3')

    // Preview uses the draft reference/volume and reports playback start.
    const preview = await jsonRequest('/preview', { method: 'POST', body: { audioPath: 'I:\\Music\\draft.wav', volume: 23 } })
    assert.equal(preview.status, 200)
    assert.equal(preview.payload.ok, true)
    assert.equal(preview.payload.format, 'wav')
    assert.equal(preview.payload.volume, 23)
    assert.deepEqual(audio.playCalls.at(-1), { reference: 'I:\\Music\\draft.wav', volume: 23 })
    const badPreview = await jsonRequest('/preview', { method: 'POST', body: { audioPath: 'I:\\Music\\missing.wav', volume: 20 } })
    assert.equal(badPreview.status, 400)
    assert.equal(badPreview.payload.code, 'AUDIO_NOT_FOUND')
    const stopped = await jsonRequest('/preview/stop', { method: 'POST', body: {} })
    assert.equal(stopped.status, 200)
    assert.ok(audio.stopCalls >= 2)

    // Test action invokes the manager with test priority 20.
    const testResponse = await jsonRequest('/test', { method: 'POST', body: {} })
    assert.equal(testResponse.status, 200)
    assert.equal(testResponse.payload.ok, true)
    assert.equal(manager.tests.length, 1)
    assert.equal(manager.tests[0].kind, 'test')
    assert.equal(manager.tests[0].priority, 20)

    // A real failure is reported honestly through the same OK envelope.
    manager.outcome = { skipped: false, entry: { time: 2, kind: 'test', ok: false, toast: 'disabled', reason: 'SYSTEM_NOTIFICATIONS_DISABLED', soundMode: 'default', soundPlayed: false, fallback: false, fallbackReason: null } }
    const disabledTest = await jsonRequest('/test', { method: 'POST', body: {} })
    assert.equal(disabledTest.status, 200)
    assert.equal(disabledTest.payload.ok, false)
    assert.equal(disabledTest.payload.code, 'SYSTEM_NOTIFICATIONS_DISABLED')
    assert.match(disabledTest.payload.message, /Windows/)

    // Only allowlisted image assets are served.
    const iconResponse = await fetch(base + '/assets/notification-fish-256.png')
    assert.equal(iconResponse.status, 200)
    assert.equal(iconResponse.headers.get('content-type'), 'image/png')
    assert.ok((await iconResponse.arrayBuffer()).byteLength > 10000)
    for (const attempt of ['/assets/notification-fish.png', '/assets/..%2Fpackage.json', '/assets/notification-worker.ps1']) {
      assert.equal((await fetch(base + attempt)).status, 404)
    }

    // Methods and size limits.
    assert.equal((await jsonRequest('/state', { method: 'POST', body: {} })).status, 405)
    const tooLarge = await jsonRequest('/config', { method: 'POST', body: JSON.stringify({ audioPath: 'x'.repeat(70000) }) })
    assert.equal(tooLarge.status, 413)
    assert.equal(tooLarge.payload.code, 'PAYLOAD_TOO_LARGE')
    assert.equal((await fetch(origin + '/api/dsh-notification-other/state')).status, 404)
  } finally {
    await new Promise((resolve) => server.close(resolve))
    await removeTempDir(dir)
  }
})
