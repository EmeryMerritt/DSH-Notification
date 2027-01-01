#!/usr/bin/env node
/**
 * Official build for DSH Notification.
 *
 * The browser artifact (client.js) is already a prebuilt DSH Client module and
 * the Host is native ESM, so the build verifies those artifacts and their
 * runtime dependencies, then creates the distributable npm tarball. No
 * transpiler, bundler, network install, or plugin dependency is required.
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import vm from 'node:vm'

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const expectedVersion = '1.1.0'
const expectedDsh = '>=0.3.0-rc.4 <1.0.0-0'
const originalFishSha256 = 'b9118623808e62cde81ecd52fcb1b4156ef9b892a731c70433c66cc6098875c6'
const checks = []

function ok(label, detail = '') {
  checks.push(label)
  console.log(`  ✓ ${label}${detail ? ` — ${detail}` : ''}`)
}

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

function runChecked(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: root, encoding: 'utf8', windowsHide: true, timeout: 120000, ...options,
  })
  if (result.error) throw result.error
  if (result.status !== 0) {
    throw new Error(`${command} failed (${result.status}):\n${result.stdout ?? ''}\n${result.stderr ?? ''}`)
  }
  return result
}

async function validateManifest() {
  const manifest = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'))
  assert.equal(manifest.name, 'dsh-notification')
  assert.equal(manifest.version, expectedVersion)
  assert.equal(manifest.type, 'module')
  assert.equal(manifest.main, './index.js')
  assert.equal(manifest.engines?.dsh, expectedDsh)
  assert.equal(manifest.exports?.['.'], './index.js')
  assert.equal(manifest.exports?.['./client'], './client.js')
  assert.equal(manifest.exports?.['./icon'], './assets/notification-fish-256.png')
  assert.equal(manifest.exports?.['./locale/*.json'], './locale/*.json')
  assert.equal(manifest.dsh?.bundle?.patch, './cordis.patch.yml')
  assert.equal(manifest.dsh?.client?.platform, 'web')
  assert.equal(manifest.dsh?.client?.immediately, true)
  assert.ok(Array.isArray(manifest.dsh.client.inject) && manifest.dsh.client.inject.length > 0)
  assert.equal(typeof manifest.scripts?.build, 'string')
  assert.equal(Object.keys(manifest.dependencies ?? {}).length, 0, 'runtime dependencies must stay empty')
  assert.equal(Object.keys(manifest.optionalDependencies ?? {}).length, 0)
  assert.equal(Object.keys(manifest.peerDependencies ?? {}).length, 0)
  ok('package.json', `${manifest.name}@${manifest.version}; engines.dsh ${manifest.engines.dsh}; no runtime npm dependencies`)
  return manifest
}

async function validateRequiredFiles() {
  const required = [
    'index.js', 'client.js', 'cordis.patch.yml', 'README.md', 'DEVELOPMENT.md', 'TESTING.md',
    'TEST_REPORT.md', 'CHANGELOG.md', 'LICENSE', '.gitignore', 'tools/build.mjs',
    'src/constants.js', 'src/config.js', 'src/host/event-listener.js', 'src/host/notification-manager.js',
    'src/host/notification-worker.js', 'src/host/audio-manager.js', 'src/host/settings-manager.js',
    'src/host/http-api.js', 'src/host/paths.js',
    'scripts/notification-worker.ps1', 'scripts/audio-player.ps1',
    'assets/notification-fish.png', 'assets/notification-fish-256.png',
    'assets/notification-fish-128.png', 'assets/notification-fish-64.png',
    'assets/notification-bell-256.png', 'locale/en.json', 'locale/zh.json', 'docs/API_VERIFICATION.md',
  ]
  for (const relative of required) {
    assert.equal(existsSync(path.join(root, relative)), true, `missing required file: ${relative}`)
  }
  ok('required source, runtime, docs and assets', `${required.length} files present`)
}

function validateSyntax() {
  const files = [
    'index.js', 'client.js', 'src/constants.js', 'src/config.js',
    'src/host/audio-manager.js', 'src/host/event-listener.js', 'src/host/http-api.js',
    'src/host/notification-manager.js', 'src/host/notification-worker.js',
    'src/host/paths.js', 'src/host/settings-manager.js', 'tools/build.mjs',
  ]
  for (const relative of files) {
    runChecked(process.execPath, ['--check', path.join(root, relative)])
  }
  ok('JavaScript syntax', `${files.length} source/runtime modules parse as ESM`)
}

async function validateHostAndAudioInterface() {
  const hostUrl = pathToFileURL(path.join(root, 'index.js')).href
  const host = await import(`${hostUrl}?build=${Date.now()}`)
  assert.equal(typeof host.apply, 'function')
  assert.ok(host.inject.includes('webServer'))
  const audio = await import(pathToFileURL(path.join(root, 'src/host/audio-manager.js')).href)
  assert.equal(typeof audio.AudioManager, 'function')
  assert.equal(typeof audio.validateAudioReference, 'function')
  assert.equal((await audio.validateAudioReference('')).reason, 'EMPTY_PATH')
  assert.equal((await audio.validateAudioReference('relative.mp3')).reason, 'NOT_ABSOLUTE')
  assert.equal((await audio.validateAudioReference(path.join(root, 'missing-reference.ogg'))).reason, 'UNSUPPORTED_EXTENSION')
  assert.equal((await audio.validateAudioReference(path.join(root, 'missing-reference.wav'))).reason, 'NOT_FOUND')
  assert.equal((await audio.validateAudioReference(path.join(root, 'missing-reference.mp3'))).reason, 'NOT_FOUND')
  const api = await import(pathToFileURL(path.join(root, 'src/host/http-api.js')).href)
  assert.equal(typeof api.createApiHandler, 'function')
  const listener = await import(pathToFileURL(path.join(root, 'src/host/event-listener.js')).href)
  assert.equal(typeof listener.attachEventListeners, 'function')
  const config = await import(pathToFileURL(path.join(root, 'src/config.js')).href)
  assert.deepEqual([...config.SOUND_MODES].sort(), ['custom', 'default', 'mute'])
  assert.equal(config.DEFAULT_CONFIG.soundMode, 'default')
  assert.equal(config.DEFAULT_CONFIG.audioPath, '')
  const handlerSource = await readFile(path.join(root, 'src/host/http-api.js'), 'utf8')
  for (const route of ['state', 'config', 'preview', 'preview/stop', 'test', 'assets/']) {
    assert.ok(handlerSource.includes(`'${route}'`) || handlerSource.includes(`'${route}`), `HTTP API route missing: ${route}`)
  }
  ok('Host ESM entry + audio reference API', 'apply/inject exports, default/custom/mute config, WAV+MP3 paths, preview/stop/test routes')
}

async function validatePrebuiltClient() {
  const source = await readFile(path.join(root, 'client.js'), 'utf8')
  for (const marker of [
    "window.__ModuleLoader__.load({", "id: 'dsh-notification'", "require('react')",
    "register(ctx, 'sidebar.panellist'", "register(ctx, 'main'", "register(ctx, 'plugins.row.config'",
    'container-type: inline-size', 'embedded: true',
  ]) {
    assert.ok(source.includes(marker), `prebuilt client marker missing: ${marker}`)
  }
  // Execute the prebuilt module shell with a minimal loader and React surface
  // to verify the artifact registers the expected DSH plugin object. Components
  // are not rendered here; runtime UI verification belongs to DSH.
  const definitions = []
  const sandbox = { window: { __ModuleLoader__: { load(definition) { definitions.push(definition) } } } }
  vm.runInNewContext(source, sandbox, { filename: 'client.js', timeout: 2000 })
  assert.equal(definitions.length, 1)
  const definition = definitions[0]
  assert.equal(definition.id, 'dsh-notification')
  assert.equal(typeof definition.factory, 'function')
  const fakeReact = {
    createElement() {}, useState() {}, useEffect() {}, useRef() {}, useId() { return 'build' },
  }
  const plugin = definition.factory((name) => {
    assert.equal(name, 'react')
    return fakeReact
  })
  assert.equal(plugin.name, 'dsh-notification')
  assert.deepEqual([...plugin.inject].sort(), ['locale', 'slots'])
  assert.equal(typeof plugin.apply, 'function')
  ok('prebuilt Client artifact', 'valid __ModuleLoader__ module; sidebar.panellist + main + plugins.row.config registrations present')
}

async function validatePatch() {
  const patch = await readFile(path.join(root, 'cordis.patch.yml'), 'utf8')
  assert.equal(/\t/.test(patch), false, 'cordis.patch.yml must not contain tabs')
  assert.match(patch, /^\s*-\s+insert:\s*$/m)
  assert.match(patch, /^\s*-\s+id:\s*dsh-notification\s*$/m)
  assert.match(patch, /^\s+name:\s*['"]?dsh-notification['"]?\s*$/m)
  assert.equal(patch.includes('!!js'), false, 'the bundle patch must stay static and data-only')
  ok('cordis.patch.yml', 'static insert of the single dsh-notification row')
}

async function validateArtwork() {
  const original = await readFile(path.join(root, 'assets/notification-fish.png'))
  assert.equal(sha256(original), originalFishSha256, 'supplied source character artwork changed')
  const single = await readFile(path.join(root, 'assets/notification-fish-256.png'))
  assert.ok(single.length <= 256 * 1024, './icon export exceeds the DSH 256 KiB icon limit')
  const expected = new Map([
    ['notification-fish-256.png', [256, 256]],
    ['notification-fish-128.png', [128, 128]],
    ['notification-fish-64.png', [64, 64]],
    ['notification-bell-256.png', [256, 256]],
  ])
  for (const [name, [width, height]] of expected) {
    const bytes = await readFile(path.join(root, 'assets', name))
    assert.deepEqual([...bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], `${name} is not PNG`)
    assert.equal(bytes.readUInt32BE(16), width, `${name} width`)
    assert.equal(bytes.readUInt32BE(20), height, `${name} height`)
    assert.equal(bytes[25], 6, `${name} must be RGBA (color type 6)`)
  }
  ok('character and bell artwork', 'original SHA-256 unchanged; 256/128/64 RGBA copies; ./icon within 256 KiB')
}

async function validateLocales() {
  for (const name of ['locale/en.json', 'locale/zh.json']) {
    const parsed = JSON.parse(await readFile(path.join(root, name), 'utf8'))
    assert.equal(parsed.meta?.title, 'DSH Notification')
    assert.equal(typeof parsed.meta?.description, 'string')
    assert.ok(parsed.meta.description.length > 60)
    assert.equal(parsed.meta.detail, undefined, 'README is the intentional plugin detail document')
  }
  ok('plugin locale metadata', 'English and Chinese titles/descriptions validated')
}

function validatePowerShell() {
  if (process.platform !== 'win32') {
    console.log('  - PowerShell parse check skipped: non-Windows build host')
    return
  }
  const powershell = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
  for (const relative of ['scripts/notification-worker.ps1', 'scripts/audio-player.ps1']) {
    const command = [
      '$errors = $null;',
      '[void][System.Management.Automation.Language.Parser]::ParseFile($env:DSH_BUILD_PS, [ref]$null, [ref]$errors);',
      'if ($errors.Count -gt 0) { $errors | ForEach-Object { [Console]::Error.WriteLine($_.ToString()) }; exit 1 }',
    ].join(' ')
    runChecked(powershell, ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', command], {
      env: { ...process.env, DSH_BUILD_PS: path.join(root, relative) },
    })
  }
  ok('Windows helper scripts', 'both PowerShell scripts parse under Windows PowerShell 5.1')
}

async function runPackCheck() {
  runChecked(process.execPath, [path.join(root, 'test/pack-check.mjs')], { stdio: 'inherit' })
  ok('privacy and dry-run pack check', 'test/pack-check.mjs passed')
}

async function packDistribution(manifest) {
  const dist = path.join(root, 'dist')
  await rm(dist, { recursive: true, force: true })
  await mkdir(dist, { recursive: true })
  // The destination is relative to cwd so the Windows cmd command line needs
  // no quoted arguments (npm treats a quoted subcommand literally in cmd /s).
  const args = ['pack', '--ignore-scripts', '--json', '--pack-destination', 'dist']
  const result = process.platform === 'win32'
    ? runChecked(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', `npm ${args.join(' ')}`], { timeout: 120000 })
    : runChecked('npm', args)
  let report
  try {
    report = JSON.parse(result.stdout)[0]
  } catch {
    throw new Error(`npm pack did not return JSON: \n${result.stdout}`)
  }
  assert.equal(report.name, manifest.name)
  assert.equal(report.version, manifest.version)
  assert.equal(report.filename, `${manifest.name}-${manifest.version}.tgz`)
  const names = new Set(report.files.map((file) => file.path.replaceAll('\\', '/')))
  const requiredPacked = [
    'index.js', 'client.js', 'package.json', 'cordis.patch.yml', 'README.md', 'LICENSE',
    'src/config.js', 'src/constants.js', 'src/host/audio-manager.js', 'src/host/event-listener.js',
    'src/host/http-api.js', 'src/host/notification-manager.js', 'src/host/notification-worker.js',
    'src/host/paths.js', 'src/host/settings-manager.js',
    'scripts/notification-worker.ps1', 'scripts/audio-player.ps1',
    'assets/notification-fish.png', 'assets/notification-fish-256.png',
    'assets/notification-fish-128.png', 'assets/notification-fish-64.png',
    'assets/notification-bell-256.png', 'locale/en.json', 'locale/zh.json',
    'docs/API_VERIFICATION.md', 'DEVELOPMENT.md', 'TEST_REPORT.md', 'CHANGELOG.md',
  ]
  for (const required of requiredPacked) assert.ok(names.has(required), `tarball is missing runtime file: ${required}`)
  for (const name of names) {
    assert.equal(name.startsWith('node_modules/') || name.includes('/node_modules/'), false, `node_modules packed: ${name}`)
    assert.equal(name.startsWith('test/') || name.startsWith('data/') || name.startsWith('release/') || name.startsWith('dist/'), false, `non-runtime content packed: ${name}`)
    assert.equal(/\.(?:mp3|wav|tmp|log|tgz|tgz\.orig)$/i.test(name), false, `test/audio/archive file packed: ${name}`)
    assert.equal(/^[A-Za-z]:\//.test(name) || name.startsWith('/') || name.includes('..'), false, `unsafe archive path: ${name}`)
    for (const part of name.split('/')) {
      assert.ok(part !== '' && part !== '.' && part !== '..' && !part.includes('\\'), `non-portable path in tarball: ${name}`)
    }
  }
  const tgzPath = path.join(dist, report.filename)
  const bytes = await readFile(tgzPath)
  const digest = sha256(bytes)
  assert.equal(bytes.length, report.size)
  await writeFile(path.join(dist, 'SHA256SUMS.txt'), `${digest}  ${report.filename}\n`, 'utf8')
  const buildManifest = {
    name: manifest.name,
    version: manifest.version,
    dshCompatibility: manifest.engines.dsh,
    filename: report.filename,
    bytes: bytes.length,
    sha256: digest,
    npmShasum: report.shasum,
    npmIntegrity: report.integrity,
    fileCount: names.size,
    files: [...names].sort(),
    originalArtworkSha256: originalFishSha256,
    buildSystem: 'DSH-Notification tools/build.mjs (prebuilt Client; ESM Host; no bundler)',
  }
  await writeFile(path.join(dist, 'build-manifest.json'), JSON.stringify(buildManifest, null, 2) + '\n', 'utf8')
  ok('npm pack distribution', `${report.filename}; ${bytes.length.toLocaleString()} bytes; ${names.size} files; SHA-256 ${digest}`)
  return { dist, report, tgzPath, digest }
}

async function verifyExtractedPackage(tgzPath, manifest) {
  const scratch = await mkdtemp(path.join(os.tmpdir(), 'dshn-build-verify-'))
  try {
    const result = spawnSync('tar', ['-xzf', tgzPath, '-C', scratch], { encoding: 'utf8', windowsHide: true, timeout: 60000 })
    if (result.error || result.status !== 0) throw new Error(`tar extraction failed: ${result.stderr ?? result.error}`)
    const packagedRoot = path.join(scratch, 'package')
    const packaged = JSON.parse(await readFile(path.join(packagedRoot, 'package.json'), 'utf8'))
    assert.equal(packaged.name, manifest.name)
    assert.equal(packaged.version, manifest.version)
    runChecked(process.execPath, ['--check', path.join(packagedRoot, 'index.js')])
    runChecked(process.execPath, ['--check', path.join(packagedRoot, 'client.js')])
    assert.equal(existsSync(path.join(packagedRoot, 'test')), false)
    assert.equal(existsSync(path.join(packagedRoot, 'node_modules')), false)
    assert.equal(existsSync(path.join(packagedRoot, 'assets/notification-fish.png')), true)
    ok('extracted tarball smoke test', 'package.json, Host entry, prebuilt Client, icon present; no test/ or node_modules/ in archive')
  } finally {
    await rm(scratch, { recursive: true, force: true })
  }
}

async function main() {
  console.log('DSH Notification — formal build')
  console.log(`Project: ${root}`)
  console.log(`Node: ${process.version}; platform: ${process.platform}`)
  const manifest = await validateManifest()
  await validateRequiredFiles()
  validateSyntax()
  await validateHostAndAudioInterface()
  await validatePrebuiltClient()
  await validatePatch()
  await validateArtwork()
  await validateLocales()
  validatePowerShell()
  await runPackCheck()
  const { report, tgzPath, digest, dist } = await packDistribution(manifest)
  await verifyExtractedPackage(tgzPath, manifest)
  console.log(`\nBUILD PASS — ${checks.length} verification groups`)
  console.log(`Tarball: ${tgzPath}`)
  console.log(`Size: ${report.size} bytes; files: ${report.files.length}`)
  console.log(`SHA-256: ${digest}`)
  console.log(`Checksums: ${path.join(dist, 'SHA256SUMS.txt')}`)
}

main().catch((error) => {
  console.error(`\nBUILD FAILED: ${error?.stack || error}`)
  process.exitCode = 1
})
