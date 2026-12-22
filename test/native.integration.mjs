/**
 * Real Windows integration checks. Run on Windows Desktop with:
 *   node test/native.integration.mjs
 * Optional: DSH_NOTIFICATION_TEST_MP3=<path to your own legal MP3 fixture>.
 * No audio fixture is stored in this repository.
 */
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { APP_NAME, APP_USER_MODEL_ID, NOTIFICATION_MESSAGES } from '../src/constants.js'
import { validateAudioReference, AudioManager, resolveWindowsPowerShell } from '../src/host/audio-manager.js'
import { NotificationWorker } from '../src/host/notification-worker.js'
import { NotificationManager } from '../src/host/notification-manager.js'
import { SettingsManager } from '../src/host/settings-manager.js'
import { makeTempDir, removeTempDir, waitFor } from './helpers.mjs'

if (process.platform !== 'win32') {
  console.log('SKIP native Windows integration on non-Windows platform')
  process.exit(0)
}

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const temp = await makeTempDir('native-')
const audio = new AudioManager({
  helperPath: path.join(root, 'scripts', 'audio-player.ps1'),
  powershellPath: resolveWindowsPowerShell(process.env),
})
let worker
let manager

function makeWav(seconds = 0.55, sampleRate = 22050, frequency = 523.25) {
  const count = Math.floor(sampleRate * seconds)
  const buffer = Buffer.alloc(44 + count * 2)
  buffer.write('RIFF', 0, 'ascii')
  buffer.writeUInt32LE(36 + count * 2, 4)
  buffer.write('WAVE', 8, 'ascii')
  buffer.write('fmt ', 12, 'ascii')
  buffer.writeUInt32LE(16, 16)
  buffer.writeUInt16LE(1, 20)
  buffer.writeUInt16LE(1, 22)
  buffer.writeUInt32LE(sampleRate, 24)
  buffer.writeUInt32LE(sampleRate * 2, 28)
  buffer.writeUInt16LE(2, 32)
  buffer.writeUInt16LE(16, 34)
  buffer.write('data', 36, 'ascii')
  buffer.writeUInt32LE(count * 2, 40)
  for (let i = 0; i < count; i++) {
    const envelope = Math.min(1, i / 600) * Math.min(1, (count - i) / 900)
    buffer.writeInt16LE(Math.round(6500 * envelope * Math.sin(2 * Math.PI * frequency * i / sampleRate)), 44 + i * 2)
  }
  return buffer
}

try {
  const wavPath = path.join(temp, 'owned-wav-fixture.wav')
  await writeFile(wavPath, makeWav())
  const fakeWav = path.join(temp, 'fake.wav')
  await writeFile(fakeWav, Buffer.from('this is not a wave file at all'))
  const corruptMp3 = path.join(temp, 'corrupt-header-valid.mp3')
  // A syntactically plausible MPEG frame header followed by junk: the bounded
  // header check passes, while the real WPF decoder must reject it.
  await writeFile(corruptMp3, Buffer.concat([Buffer.from([0xff, 0xfb, 0x90, 0x64]), Buffer.alloc(800, 0x55)]))
  const badExt = path.join(temp, 'owned-wav-fixture.ogg')
  await writeFile(badExt, await readFile(wavPath))

  console.log('NATIVE audio validation')
  assert.equal((await validateAudioReference('')).reason, 'EMPTY_PATH')
  assert.equal((await validateAudioReference('relative.mp3')).reason, 'NOT_ABSOLUTE')
  assert.equal((await validateAudioReference(path.join(temp, 'missing.wav'))).reason, 'NOT_FOUND')
  assert.equal((await validateAudioReference(badExt)).reason, 'UNSUPPORTED_EXTENSION')
  assert.equal((await validateAudioReference(fakeWav)).reason, 'INVALID_FORMAT')
  assert.equal((await validateAudioReference(wavPath)).format, 'wav')
  assert.equal((await validateAudioReference(corruptMp3)).valid, true, 'this fixture deliberately passes the header-only check')

  console.log('NATIVE WPF playback — WAV and volume readback')
  const wavPlay = await audio.play(wavPath, 37, { signal: new AbortController().signal })
  console.log('  wav:', JSON.stringify(wavPlay))
  assert.equal(wavPlay.ok, true)
  assert.equal(wavPlay.format, 'wav')
  assert.ok(Math.abs(wavPlay.volume - 0.37) < 0.001)
  await waitFor(() => audio.current === null, 3000)

  const mp3Path = process.env.DSH_NOTIFICATION_TEST_MP3
  if (mp3Path && existsSync(mp3Path)) {
    console.log('NATIVE WPF playback — MP3 and volume readback')
    const mp3Validation = await validateAudioReference(mp3Path)
    assert.equal(mp3Validation.valid, true, `MP3 fixture must be valid: ${mp3Validation.reason}`)
    assert.equal(mp3Validation.format, 'mp3')
    const mp3Play = await audio.play(mp3Path, 62, { signal: new AbortController().signal })
    console.log('  mp3:', JSON.stringify(mp3Play))
    assert.equal(mp3Play.ok, true)
    assert.equal(mp3Play.format, 'mp3')
    assert.ok(Math.abs(mp3Play.volume - 0.62) < 0.001)
    await waitFor(() => audio.current === null, 3500)
  } else {
    console.log('  SKIP MP3 playback: set DSH_NOTIFICATION_TEST_MP3 to a legal local MP3 fixture')
  }

  console.log('NATIVE persistent WinRT notification worker')
  worker = new NotificationWorker({
    scriptPath: path.join(root, 'scripts', 'notification-worker.ps1'),
    powershellPath: resolveWindowsPowerShell(process.env),
    appUserModelId: APP_USER_MODEL_ID,
    displayName: APP_NAME,
    registrationIconPath: path.join(root, 'assets', 'notification-fish-256.png'),
    logger: null,
  })
  await worker.ensureStarted()
  assert.equal(worker.state, 'ready')
  assert.equal(worker.registered, true)
  assert.equal(worker.setting, 'Enabled')
  const firstPid = worker.child.pid
  const status1 = await worker.status()
  assert.equal(status1.ok, true)
  assert.equal(status1.setting, 'Enabled')

  console.log('NATIVE Chinese Toast with custom character icon and silent system sound')
  const customToast = await worker.notify({
    title: NOTIFICATION_MESSAGES.turn.title,
    body: NOTIFICATION_MESSAGES.turn.body,
    showIcon: true,
    iconPath: path.join(root, 'assets', 'notification-fish-256.png'),
    silent: true,
    tag: 'native-test-0001',
  })
  console.log('  toast:', JSON.stringify(customToast))
  assert.equal(customToast.ok, true)
  assert.equal(customToast.rendered.silent, true)
  assert.equal(customToast.rendered.hasIcon, true)
  assert.equal(customToast.rendered.titleLength, NOTIFICATION_MESSAGES.turn.title.length)
  assert.equal(customToast.rendered.bodyLength, NOTIFICATION_MESSAGES.turn.body.length)

  console.log('NATIVE Chinese Toast with Windows default sound and no custom icon')
  const defaultToast = await worker.notify({
    title: NOTIFICATION_MESSAGES.confirm.title,
    body: NOTIFICATION_MESSAGES.confirm.body,
    showIcon: false,
    iconPath: '',
    silent: false,
    tag: 'native-test-0002',
  })
  console.log('  toast:', JSON.stringify(defaultToast))
  assert.equal(defaultToast.ok, true)
  assert.equal(defaultToast.rendered.silent, false)
  assert.equal(defaultToast.rendered.hasIcon, false)
  assert.equal(worker.child.pid, firstPid, 'the ToastNotifier worker must be reused across notifications')
  assert.equal(worker.restartTimes.length, 1, 'no reinitialization per notification')

  const keyCheck = spawnSync('reg', ['query', `HKCU\\Software\\Classes\\AppUserModelId\\${APP_USER_MODEL_ID}`], { encoding: 'utf8', windowsHide: true })
  assert.equal(keyCheck.status, 0, 'the plugin AUMID must be registered per user')
  assert.match(keyCheck.stdout, /DSH Notification/)

  console.log('NATIVE end-to-end NotificationManager with real worker and WPF audio')
  const settings = new SettingsManager({ file: path.join(temp, 'settings.json') })
  await settings.load()
  await settings.update({ soundMode: 'custom', audioPath: wavPath, volume: 28 })
  manager = new NotificationManager({
    settings,
    audio,
    worker,
    logger: null,
    characterIconPath: path.join(root, 'assets', 'notification-fish-256.png'),
    genericIconPath: path.join(root, 'assets', 'notification-bell-256.png'),
    diagnosticsFile: path.join(temp, 'diagnostics.jsonl'),
  })
  const customResult = await manager.notify({ kind: 'turn', dedupeKey: 'native:turn:1' })
  console.log('  custom result:', JSON.stringify(customResult.entry))
  assert.equal(customResult.entry.toast, 'shown')
  assert.equal(customResult.entry.soundMode, 'custom')
  assert.equal(customResult.entry.soundPlayed, true)
  assert.equal(customResult.entry.fallback, false)
  await waitFor(() => audio.current === null, 3000)

  await settings.update({ soundMode: 'custom', audioPath: path.join(temp, 'gone.mp3') })
  const fallbackResult = await manager.notify({ kind: 'confirm', dedupeKey: 'native:confirm:1' })
  console.log('  fallback result:', JSON.stringify(fallbackResult.entry))
  assert.equal(fallbackResult.entry.toast, 'shown')
  assert.equal(fallbackResult.entry.soundMode, 'default')
  assert.equal(fallbackResult.entry.fallback, true)
  assert.equal(fallbackResult.entry.fallbackReason, 'NOT_FOUND')

  await settings.update({ soundMode: 'custom', audioPath: corruptMp3 })
  const decoderFallback = await manager.notify({ kind: 'turn', dedupeKey: 'native:turn:decoder' })
  console.log('  decoder fallback result:', JSON.stringify(decoderFallback.entry))
  assert.equal(decoderFallback.entry.toast, 'shown')
  assert.equal(decoderFallback.entry.soundMode, 'default')
  assert.equal(decoderFallback.entry.fallback, true)
  assert.equal(decoderFallback.entry.soundPlayed, false)
  assert.match(decoderFallback.entry.fallbackReason, /^AUDIO_/)
  await waitFor(() => audio.current === null, 3000)

  await manager.flushDiagnostics()
  const lines = (await readFile(path.join(temp, 'diagnostics.jsonl'), 'utf8')).trim().split(/\r?\n/).map((line) => JSON.parse(line))
  assert.equal(lines.length, 3)
  assert.equal(JSON.stringify(lines).includes('owned-wav-fixture'), false)

  console.log('PASS native integration: real WinRT Toast, persistent worker, WAV' + (mp3Path && existsSync(mp3Path) ? ', MP3' : '') + ', custom/default/invalid-path/decoder-fallback, AUMID registry')
} finally {
  try { manager?.dispose() } catch { /* ignore */ }
  try { audio.dispose() } catch { /* ignore */ }
  try { worker?.dispose() } catch { /* ignore */ }
  await new Promise((resolve) => setTimeout(resolve, 250))
  await removeTempDir(temp)
}
