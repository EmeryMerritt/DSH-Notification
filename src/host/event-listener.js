import { NOTIFICATION_PRIORITY } from '../constants.js'

const CONFIRM_DEDUPE_MS = 1500
const MAX_TRACKED_SESSIONS = 2000

/**
 * Host event adapter. Only real DSH events are consulted:
 * - `session/event` durable `turn/end` with reason.kind === 'completed';
 * - the prepended `approval/request` waterfall observer;
 * - the prepended `user-questions/request` waterfall observer.
 * AI prose is never parsed and no polling is used.
 */
export function attachEventListeners(ctx, { settings, notificationManager }) {
  const lastCompletedTurn = new Map()
  const recentConfirms = new Map()

  const touchSession = (sessionId, turn) => {
    if (lastCompletedTurn.has(sessionId)) lastCompletedTurn.delete(sessionId)
    lastCompletedTurn.set(sessionId, turn)
    while (lastCompletedTurn.size > MAX_TRACKED_SESSIONS) {
      const oldest = lastCompletedTurn.keys().next().value
      lastCompletedTurn.delete(oldest)
    }
  }

  const claimConfirmation = (dedupeKey) => {
    const now = Date.now()
    for (const [key, time] of recentConfirms) {
      if (now - time > CONFIRM_DEDUPE_MS) recentConfirms.delete(key)
    }
    if (recentConfirms.has(dedupeKey)) return false
    recentConfirms.set(dedupeKey, now)
    return true
  }

  const notifyConfirm = (dedupeKey) => {
    if (!claimConfirmation(dedupeKey)) return
    void notificationManager.notify({
      kind: 'confirm',
      priority: NOTIFICATION_PRIORITY.confirm,
      dedupeKey,
    }).catch(() => {})
  }

  const onSessionEvent = (session, event) => {
    try {
      if (event?.type !== 'turn/end') return
      if (event.data?.reason?.kind !== 'completed') return
      if (session?.header?.origin === 'subagent') return
      const sessionId = String(session?.id ?? '')
      const turn = Number(event.data?.turn)
      if (sessionId === '' || !Number.isFinite(turn)) return
      const last = lastCompletedTurn.get(sessionId)
      // A completed turn is notified at most once, including if an observer or
      // replay emits the same durable completion again.
      if (last !== undefined && turn <= last) return
      touchSession(sessionId, turn)
      const config = settings.get()
      if (!config.enabled || !config.notifyTurn) return
      void notificationManager.notify({
        kind: 'turn',
        priority: NOTIFICATION_PRIORITY.turn,
        dedupeKey: `turn:${sessionId}:${turn}`,
      }).catch(() => {})
    } catch {
      // An observer must never disturb a committed DSH event.
    }
  }

  const onApprovalRequest = (req, next) => {
    try {
      const config = settings.get()
      if (config.enabled && config.notifyConfirm) {
        const callId = typeof req?.callId === 'string' && req.callId !== '' ? `call:${req.callId}` : null
        const fallback = `approval:${String(req?.agent?.id ?? '')}:${String(req?.toolName ?? '')}:${String(req?.reason ?? '')}`
        notifyConfirm(callId || fallback)
      }
    } catch {
      // Observation is best-effort; the approval waterfall must still proceed.
    }
    return next()
  }

  const onUserQuestion = (request, next) => {
    try {
      const config = settings.get()
      if (config.enabled && config.notifyConfirm) {
        const question = Array.isArray(request?.questions) ? request.questions : []
        const intentCall = question.find((item) => typeof item?.intent?.callId === 'string')?.intent.callId
        const callId = typeof request?.wait?.callId === 'string' ? request.wait.callId
          : typeof intentCall === 'string' ? intentCall
            : null
        const fallback = `question:${String(request?.agent?.id ?? '')}:${question.map((item) => String(item?.id ?? '')).join(',')}`
        notifyConfirm(callId ? `call:${callId}` : fallback)
      }
    } catch {
      // Never claim, delay, or fail a real user-question prompt.
    }
    return next()
  }

  const disposers = [
    ctx.on('session/event', onSessionEvent, { global: true }),
    ctx.on('approval/request', onApprovalRequest, { prepend: true, global: true }),
    ctx.on('user-questions/request', onUserQuestion, { prepend: true, global: true }),
  ]
  return () => {
    for (const dispose of disposers) {
      try { dispose?.() } catch { /* fiber teardown already removed it */ }
    }
  }
}
