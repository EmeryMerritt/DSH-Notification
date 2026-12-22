import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_CONFIG } from '../src/config.js'
import { attachEventListeners } from '../src/host/event-listener.js'

function harness(initial = {}) {
  const config = { ...DEFAULT_CONFIG, ...initial }
  const handlers = new Map()
  const jobs = []
  const ctx = {
    on(name, fn, options) {
      handlers.set(name, { fn, options })
      return () => handlers.delete(name)
    },
  }
  const settings = { get: () => ({ ...config }) }
  const notificationManager = {
    notify(job) {
      jobs.push(job)
      return Promise.resolve({ skipped: false })
    },
  }
  const dispose = attachEventListeners(ctx, { settings, notificationManager })
  return { config, handlers, jobs, dispose, settings }
}

const turnEnd = (turn, kind = 'completed') => ({ type: 'turn/end', seq: turn + 1, time: 1, data: { turn, reason: { kind } } })

test('subscribes to the verified events with observer order', () => {
  const h = harness()
  assert.equal(h.handlers.size, 3)
  assert.deepEqual(h.handlers.get('session/event').options, { global: true })
  for (const name of ['approval/request', 'user-questions/request']) {
    assert.equal(h.handlers.get(name).options.prepend, true)
    assert.equal(h.handlers.get(name).options.global, true)
  }
  h.dispose()
  assert.equal(h.handlers.size, 0)
})

test('only successful root turn/end notifies and a turn notifies once', () => {
  const h = harness()
  const handler = h.handlers.get('session/event').fn
  const root = { id: 'session-a', header: { origin: 'standard' } }
  handler(root, turnEnd(1))
  handler(root, turnEnd(1))
  assert.equal(h.jobs.length, 1)
  assert.equal(h.jobs[0].kind, 'turn')
  assert.equal(h.jobs[0].priority, 10)
  assert.equal(h.jobs[0].dedupeKey, 'turn:session-a:1')

  for (const kind of ['aborted', 'blocked', 'error', 'max-tokens', 'interrupted', 'forked']) {
    handler(root, turnEnd(2, kind))
  }
  handler({ id: 'child', header: { origin: 'subagent' } }, turnEnd(1))
  handler(root, { type: 'assistant/message', data: {} })
  handler(root, { type: 'turn/start', data: { turn: 3 } })
  handler(root, { type: 'user/message', data: {} })
  assert.equal(h.jobs.length, 1)

  handler(root, turnEnd(2))
  handler(root, turnEnd(3))
  handler(root, turnEnd(4))
  assert.deepEqual(h.jobs.map((job) => job.dedupeKey), [
    'turn:session-a:1', 'turn:session-a:2', 'turn:session-a:3', 'turn:session-a:4',
  ])
  // An older duplicated event remains suppressed.
  handler(root, turnEnd(2))
  assert.equal(h.jobs.length, 4)
})

test('master and per-event switches stop automatic notifications', () => {
  const h = harness({ enabled: false })
  const handler = h.handlers.get('session/event').fn
  const root = { id: 'session-b', header: {} }
  handler(root, turnEnd(1))
  assert.equal(h.jobs.length, 0)
  h.config.enabled = true
  h.config.notifyTurn = false
  handler(root, turnEnd(2))
  assert.equal(h.jobs.length, 0)
  h.config.notifyTurn = true
  handler(root, turnEnd(3))
  assert.equal(h.jobs.length, 1)
  h.config.notifyConfirm = false
  let nextCalls = 0
  const next = () => { nextCalls++; return 'delegated' }
  assert.equal(h.handlers.get('approval/request').fn({ callId: 'c1', toolName: 'exec' }, next), 'delegated')
  assert.equal(h.handlers.get('user-questions/request').fn({ wait: { callId: 'c2' }, questions: [{ id: 'q' }] }, next), 'delegated')
  assert.equal(nextCalls, 2)
  assert.equal(h.jobs.length, 1)
})

test('approval and structured-question observers notify and always delegate', () => {
  const h = harness()
  const approval = h.handlers.get('approval/request').fn
  const question = h.handlers.get('user-questions/request').fn
  const root = { id: 'session-c', header: {} }
  let nextCalls = 0
  const next = () => { nextCalls++; return Promise.resolve('ui-outcome') }

  const reqA = { agent: root, toolName: 'pwsh', callId: 'call-1' }
  const first = approval(reqA, next)
  assert.equal(nextCalls, 1)
  approval(reqA, next)
  assert.equal(nextCalls, 2)
  assert.equal(h.jobs.length, 1)
  assert.equal(h.jobs[0].kind, 'confirm')
  assert.equal(h.jobs[0].priority, 30)
  assert.equal(h.jobs[0].dedupeKey, 'call:call-1')

  // A distinct live request gets its own notification.
  approval({ ...reqA, callId: 'call-2' }, next)
  assert.equal(h.jobs.length, 2)

  // A structured user question with the same call id is one pending prompt.
  question({ agent: root, wait: { callId: 'call-1' }, questions: [{ id: 'q1' }] }, next)
  assert.equal(h.jobs.length, 2)
  question({ agent: root, wait: { callId: 'call-3' }, questions: [{ id: 'q1' }] }, next)
  question({ agent: root, wait: { callId: 'call-3' }, questions: [{ id: 'q1' }] }, next)
  assert.equal(h.jobs.length, 3)
  assert.equal(h.jobs[2].dedupeKey, 'call:call-3')

  // Plan-review and CUA approval intents carry their call id on the intent.
  question({ agent: root, questions: [{ id: 'plan', intent: { kind: 'plan-review', approve: 'Approve', callId: 'plan-1' } }] }, next)
  assert.equal(h.jobs.length, 4)
  assert.equal(h.jobs[3].dedupeKey, 'call:plan-1')
  assert.equal(nextCalls, 7)
  assert.equal(typeof first.then, 'function')
})

test('an observer failure never blocks a real waterfall or committed event', () => {
  const h = harness()
  let nextCalls = 0
  const next = () => { nextCalls++; return 'ui-outcome' }
  h.settings.get = () => { throw new Error('settings stub failed') }
  assert.equal(h.handlers.get('approval/request').fn({ callId: 'x', toolName: 'exec' }, next), 'ui-outcome')
  assert.equal(h.handlers.get('user-questions/request').fn({ wait: { callId: 'y' }, questions: [{ id: 'q' }] }, next), 'ui-outcome')
  assert.doesNotThrow(() => h.handlers.get('session/event').fn({ id: 's', header: {} }, turnEnd(1)))
  assert.equal(nextCalls, 2)
  assert.equal(h.jobs.length, 0)
})
