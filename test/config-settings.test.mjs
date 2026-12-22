import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { DEFAULT_CONFIG, validatePatch, normalizeStoredConfig, ConfigError } from '../src/config.js'
import { SettingsManager } from '../src/host/settings-manager.js'
import { makeTempDir, removeTempDir } from './helpers.mjs'

test('settings default on first run and persist atomically across instances', async () => {
  const dir = await makeTempDir('settings-')
  try {
    const file = path.join(dir, 'settings.json')
    const first = new SettingsManager({ file })
    await first.load()
    assert.deepEqual(first.get(), DEFAULT_CONFIG)
    await first.update({ volume: 45, notifyTurn: false, soundMode: 'custom', audioPath: '  I:\\Sounds\\reminder.wav  ' })
    assert.equal(first.get().volume, 45)
    assert.equal(first.get().notifyTurn, false)
    assert.equal(first.get().audioPath, 'I:\\Sounds\\reminder.wav')
    const document = JSON.parse(await readFile(file, 'utf8'))
    assert.equal(document.schemaVersion, 1)
    assert.equal(document.volume, 45)
    const leftovers = (await readdir(dir)).filter((name) => name.endsWith('.tmp'))
    assert.deepEqual(leftovers, [])
    const second = new SettingsManager({ file })
    await second.load()
    assert.deepEqual(second.get(), first.get())
  } finally {
    await removeTempDir(dir)
  }
})

test('invalid patches reject without changing memory or disk', async () => {
  const dir = await makeTempDir('settings-')
  try {
    const file = path.join(dir, 'settings.json')
    const manager = new SettingsManager({ file })
    await manager.load()
    await manager.update({ volume: 35 })
    const before = await readFile(file, 'utf8')
    for (const patch of [
      { volume: 'loud' },
      { volume: Number.NaN },
      { enabled: 'yes' },
      { soundMode: 'other' },
      { audioPath: 42 },
      { audioPath: 'bad\u0000path' },
      { audioPath: 'x'.repeat(5000) },
      { unknownField: true },
      [],
      null,
    ]) {
      await assert.rejects(() => manager.update(patch), (error) => error instanceof ConfigError && error.code === 'INVALID_CONFIG')
    }
    assert.equal(manager.get().volume, 35)
    assert.equal(await readFile(file, 'utf8'), before)
    assert.equal(validatePatch(DEFAULT_CONFIG, { volume: 120 }).volume, 100)
    assert.equal(validatePatch(DEFAULT_CONFIG, { volume: -5 }).volume, 0)
    assert.equal(validatePatch(DEFAULT_CONFIG, { volume: 33.6 }).volume, 34)
  } finally {
    await removeTempDir(dir)
  }
})

test('concurrent updates serialize without losing fields', async () => {
  const dir = await makeTempDir('settings-')
  try {
    const file = path.join(dir, 'settings.json')
    const manager = new SettingsManager({ file })
    await manager.load()
    await Promise.all([
      manager.update({ volume: 21 }),
      manager.update({ enabled: false }),
      manager.update({ notifyTurn: false }),
      manager.update({ notifyConfirm: false }),
      manager.update({ soundMode: 'mute' }),
      manager.update({ volume: 79 }),
    ])
    const reloaded = new SettingsManager({ file })
    await reloaded.load()
    assert.equal(reloaded.get().volume, 79)
    assert.equal(reloaded.get().enabled, false)
    assert.equal(reloaded.get().notifyTurn, false)
    assert.equal(reloaded.get().notifyConfirm, false)
    assert.equal(reloaded.get().soundMode, 'mute')
    const persisted = JSON.parse(await readFile(file, 'utf8'))
    assert.equal(persisted.volume, 79)
    assert.deepEqual((await readdir(dir)).filter((name) => name.endsWith('.tmp')), [])
  } finally {
    await removeTempDir(dir)
  }
})

test('a corrupt JSON document is backed up and defaults are restored', async () => {
  const dir = await makeTempDir('settings-')
  try {
    const file = path.join(dir, 'settings.json')
    await writeFile(file, '{"volume": broken', 'utf8')
    const manager = new SettingsManager({ file })
    await manager.load()
    assert.deepEqual(manager.get(), DEFAULT_CONFIG)
    assert.equal(manager.recovered, true)
    assert.deepEqual(manager.issues, ['CORRUPT_FILE'])
    const files = await readdir(dir)
    assert.ok(files.some((name) => name.startsWith('settings.json.corrupt-') && name.endsWith('.bak')))
    await manager.update({ volume: 64 })
    const reloaded = new SettingsManager({ file })
    await reloaded.load()
    assert.equal(reloaded.get().volume, 64)
    assert.equal(reloaded.recovered, false)
  } finally {
    await removeTempDir(dir)
  }
})

test('partially invalid stored values recover per field', async () => {
  const dir = await makeTempDir('settings-')
  try {
    const file = path.join(dir, 'settings.json')
    await writeFile(file, JSON.stringify({
      enabled: 'yes', notifyTurn: false, notifyConfirm: true, soundMode: 'weird',
      audioPath: 123, volume: 'loud', showIcon: false, useCharacterIcon: true,
    }), 'utf8')
    const manager = new SettingsManager({ file })
    await manager.load()
    assert.equal(manager.get().enabled, true)
    assert.equal(manager.get().notifyTurn, false)
    assert.equal(manager.get().showIcon, false)
    assert.equal(manager.get().soundMode, 'default')
    assert.equal(manager.get().audioPath, '')
    assert.equal(manager.get().volume, DEFAULT_CONFIG.volume)
    assert.equal(manager.recovered, true)
    assert.ok(manager.issues.includes('INVALID_enabled'))
    assert.ok(manager.issues.includes('INVALID_soundMode'))
    const normalized = normalizeStoredConfig({ volume: 130, enabled: false })
    assert.equal(normalized.config.volume, 100)
    assert.equal(normalized.config.enabled, false)
    assert.ok(normalized.issues.includes('CLAMPED_volume'))
  } finally {
    await removeTempDir(dir)
  }
})
