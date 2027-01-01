/**
 * Optional integration against the installed DSH Cordis runtime (read-only).
 * Run with Electron's Node mode so the ASAR module can be imported:
 *   $env:ELECTRON_RUN_AS_NODE='1'
 *   & $env:DSH_NODE_EXECUTABLE test/cordis.integration.mjs
 * It never starts DSH or modifies its profile.
 */
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { attachEventListeners } from '../src/host/event-listener.js'

if (!process.env.DSH_INSTALL_DIR || !process.env.DSH_NODE_EXECUTABLE) {
  console.log('SKIP Cordis integration: DSH_INSTALL_DIR / DSH_NODE_EXECUTABLE not set')
  process.exit(0)
}

const cordisEntry = path.resolve(process.env.DSH_INSTALL_DIR, '..', 'cordis', 'lib', 'index.js')
const bootEntry = path.resolve(process.env.DSH_INSTALL_DIR, '..', 'dsh-app-boot', 'lib', 'index.js')
const semver = createRequire(bootEntry)('semver')
const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
const runningDsh = JSON.parse(await readFile(path.resolve(process.env.DSH_INSTALL_DIR, 'package.json'), 'utf8')).version
assert.ok(semver.satisfies(runningDsh, manifest.engines.dsh, { includePrerelease: true }), `DSH ${runningDsh} must satisfy ${manifest.engines.dsh}`)
for (const accepted of ['0.3.0-rc.4', '0.3.0', '0.3.9', '0.4.0-alpha.1', '0.4.0-rc.2', '0.4.0', '0.4.9', '0.5.0-alpha.1', '0.5.0', '0.9.9']) {
  assert.ok(semver.satisfies(accepted, manifest.engines.dsh, { includePrerelease: true }), `range should accept ${accepted}`)
}
for (const rejected of ['1.0.0-alpha.1', '1.0.0', '2.0.0']) {
  assert.equal(semver.satisfies(rejected, manifest.engines.dsh, { includePrerelease: true }), false, `range should not claim ${rejected}`)
}
console.log(`COMPAT manifest ${manifest.name}@${manifest.version}: DSH ${runningDsh} satisfies ${manifest.engines.dsh}`)
const { Context } = await import(pathToFileURL(cordisEntry).href)
const root = new Context()
let config = { enabled: true, notifyTurn: true, notifyConfirm: true }
const jobs = []
const settings = { get: () => ({ ...config }) }
const notificationManager = {
  notify(job) {
    jobs.push(job)
    return Promise.resolve({ skipped: false })
  },
}
const uiCalls = []

// Register the terminal UI answerers FIRST, as DSH does before user plugins.
root.on('approval/request', async (req) => {
  uiCalls.push(`approval:${req.callId}`)
  return 'allowed-once'
})
root.on('user-questions/request', async (request) => {
  uiCalls.push(`question:${request.wait?.callId || request.questions?.[0]?.intent?.callId}`)
  return { answers: [] }
})

// The production wiring form: attachEventListeners registered as a fiber effect.
const fiber = root.plugin((ctx) => {
  ctx.effect(() => attachEventListeners(ctx, { settings, notificationManager }))
})
await fiber
await new Promise((resolve) => setImmediate(resolve))

const approvalOutcome = await root.waterfall(
  'approval/request',
  { agent: { id: 'agent-1' }, toolName: 'pwsh', callId: 'call-approval' },
  async () => 'unavailable',
)
assert.equal(approvalOutcome, 'allowed-once', 'the real UI answerer still owns the decision')
assert.ok(uiCalls.includes('approval:call-approval'))
assert.equal(jobs.length, 1)
assert.equal(jobs[0].kind, 'confirm')
assert.equal(jobs[0].priority, 30)

const questionOutcome = await root.waterfall(
  'user-questions/request',
  { agent: { id: 'agent-1' }, wait: { callId: 'call-question' }, questions: [{ id: 'q1', question: 'Continue?' }] },
  async () => { throw new Error('NO_PROVIDER') },
)
assert.deepEqual(questionOutcome, { answers: [] })
assert.ok(uiCalls.includes('question:call-question'))
assert.equal(jobs.length, 2)
assert.equal(jobs[1].kind, 'confirm')

// Same callId delivered by both real prompt paths collapses to one queued reminder.
await root.waterfall(
  'user-questions/request',
  { agent: { id: 'agent-1' }, wait: { callId: 'call-approval' }, questions: [{ id: 'q1' }] },
  async () => ({ answers: [] }),
)
assert.equal(jobs.length, 2)

const session = { id: 'session-real', header: { origin: 'standard' } }
const completed = { type: 'turn/end', seq: 2, time: 1, data: { turn: 1, reason: { kind: 'completed' } } }
root.emit('session/event', session, completed)
root.emit('session/event', session, completed)
root.emit('session/event', session, { ...completed, data: { turn: 2, reason: { kind: 'aborted', reason: { kind: 'user' } } } })
await new Promise((resolve) => setImmediate(resolve))
assert.equal(jobs.length, 3)
assert.equal(jobs[2].kind, 'turn')
assert.equal(jobs[2].priority, 10)

// Fiber teardown removes all three observers but leaves the UI answerers intact.
await fiber.dispose()
await new Promise((resolve) => setImmediate(resolve))
const afterDispose = await root.waterfall(
  'approval/request',
  { agent: { id: 'agent-1' }, toolName: 'pwsh', callId: 'call-after-dispose' },
  async () => 'unavailable',
)
assert.equal(afterDispose, 'allowed-once')
assert.equal(jobs.length, 3, 'no notification observer may survive plugin disposal')
await root.fiber.dispose()
console.log('PASS real Cordis integration: prepend order, waterfall delegation, dedupe, durable event, fiber disposal')
