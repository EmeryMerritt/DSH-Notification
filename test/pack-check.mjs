import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { readFile, readdir, stat } from 'node:fs/promises'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const manifest = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'))
assert.equal(manifest.name, 'dsh-notification')
assert.equal(manifest.version, '1.1.0')
assert.equal(manifest.engines.dsh, '>=0.3.0-rc.4 <1.0.0-0')
assert.equal(manifest.dsh.bundle.patch, './cordis.patch.yml')
assert.equal(manifest.exports['./client'], './client.js')
assert.equal(manifest.exports['./icon'], './assets/notification-fish-256.png')
assert.equal(manifest.dsh.client.platform, 'web')
assert.equal(manifest.dsh.client.immediately, true)

for (const required of [
  'index.js', 'client.js', 'cordis.patch.yml', 'src/constants.js', 'src/config.js',
  'src/host/event-listener.js', 'src/host/notification-manager.js', 'src/host/notification-worker.js',
  'src/host/audio-manager.js', 'src/host/settings-manager.js', 'src/host/http-api.js', 'src/host/paths.js',
  'scripts/notification-worker.ps1', 'scripts/audio-player.ps1',
  'assets/notification-fish.png', 'assets/notification-fish-256.png', 'assets/notification-fish-128.png',
  'assets/notification-fish-64.png', 'assets/notification-bell-256.png',
  'locale/en.json', 'locale/zh.json', 'README.md', 'DEVELOPMENT.md', 'TESTING.md', 'LICENSE',
]) {
  assert.equal(existsSync(path.join(root, required)), true, `missing runtime/documentation file: ${required}`)
}

// The supplied character image must remain byte-for-byte the original asset.
const original = await readFile(path.join(root, 'assets', 'notification-fish.png'))
assert.equal(createHash('sha256').update(original).digest('hex'), 'b9118623808e62cde81ecd52fcb1b4156ef9b892a731c70433c66cc6098875c6')
for (const name of ['notification-fish-256.png', 'notification-fish-128.png', 'notification-fish-64.png', 'notification-bell-256.png']) {
  const file = path.join(root, 'assets', name)
  const info = await stat(file)
  assert.ok(info.size > 5000, `${name} is unexpectedly small`)
  const bytes = await readFile(file)
  assert.deepEqual([...bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], `${name} must be a PNG`)
  const width = bytes.readUInt32BE(16)
  const height = bytes.readUInt32BE(20)
  const colorType = bytes[25]
  assert.equal(width, height, `${name} must be square`)
  assert.equal(colorType, 6, `${name} must be RGBA with an alpha channel`)
  if (name !== 'notification-bell-256.png') {
    const expected = Number(name.match(/-(\d+)\.png$/)?.[1])
    assert.equal(width, expected)
  }
}
const icon = await stat(path.join(root, manifest.exports['./icon']))
assert.ok(icon.size <= 256 * 1024, 'DSH ./icon export must stay within its 256 KiB limit')

// No audio, keys, runtime data, or dependency directories may be tracked or packed.
const forbiddenExt = /\.(?:mp3|wav|m4a|flac|ogg|aac|wma|tgz|pem|key|p12)$/i
const skipDirs = new Set(['.git', 'node_modules', 'release', 'dist', 'data', '__pycache__'])
async function walk(directory, relative = '') {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.isDirectory() && skipDirs.has(entry.name)) continue
    const rel = relative ? `${relative}/${entry.name}` : entry.name
    const full = path.join(directory, entry.name)
    if (entry.isDirectory()) await walk(full, rel)
    else {
      assert.equal(forbiddenExt.test(rel), false, `forbidden file in project: ${rel}`)
      if (/\.(?:js|mjs|cjs|json|md|yml|yaml|txt|ps1)$/i.test(rel) && rel !== 'test/pack-check.mjs') {
        const text = await readFile(full, 'utf8')
        assert.equal(/C:\\Users\\|C:\/Users\//.test(text), false, `personal Windows profile path in ${rel}`)
        assert.equal(text.includes('29912'), false, `workstation account identifier in ${rel}`)
        assert.equal(/(?:https?:\/\/)?(?:www\.)?(?:bilibili\.com|b23\.tv)\//i.test(text), false, `audio-source URL in ${rel}`)
      }
    }
  }
}
await walk(root)

// Validate the real packed file list produced by npm.
const packed = process.platform === 'win32'
  ? spawnSync(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', 'npm pack --dry-run --json --ignore-scripts'], {
      cwd: root, encoding: 'utf8', timeout: 60000, windowsHide: true,
    })
  : spawnSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], {
      cwd: root, encoding: 'utf8', timeout: 60000,
    })
assert.equal(packed.status, 0, `npm pack --dry-run failed: ${packed.stderr}`)
const report = JSON.parse(packed.stdout)[0]
const names = new Set(report.files.map((file) => file.path.replaceAll('\\', '/')))
for (const required of [
  'index.js', 'client.js', 'cordis.patch.yml', 'package.json', 'README.md', 'LICENSE',
  'src/host/http-api.js', 'scripts/notification-worker.ps1', 'assets/notification-fish-256.png',
  'locale/en.json', 'docs/API_VERIFICATION.md', 'locale/zh.json',
]) {
  assert.ok(names.has(required), `packed file list is missing ${required}`)
}
for (const name of names) {
  assert.equal(name.startsWith('test/'), false, `test files must not be packed: ${name}`)
  assert.equal(name.startsWith('data/'), false, `runtime data must not be packed: ${name}`)
  assert.equal(forbiddenExt.test(name), false, `forbidden file packed: ${name}`)
}
assert.ok(names.has('assets/notification-fish.png'), 'complete project icon source should be packed as well')
console.log(`PASS pack check: ${manifest.name}@${manifest.version}, ${names.size} packed files, no audio/personal paths/runtime data`)
