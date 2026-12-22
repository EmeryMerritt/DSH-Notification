import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { NOTIFICATION_PRIORITY, ROUTE_PREFIX, VERSION } from '../constants.js'

const MAX_BODY_BYTES = 64 * 1024
const ASSET_FILES = Object.freeze({
  'notification-fish-256.png': 'image/png',
  'notification-fish-128.png': 'image/png',
  'notification-fish-64.png': 'image/png',
  'notification-bell-256.png': 'image/png',
})

const PUBLIC_MESSAGES = Object.freeze({
  INVALID_CONFIG: '设置值无效，未保存任何更改。',
  INVALID_JSON: '请求内容不是有效的 JSON。',
  PAYLOAD_TOO_LARGE: '请求内容过大。',
  UNSUPPORTED_MEDIA_TYPE: '请求必须使用 application/json。',
  MISSING_CLIENT_HEADER: '缺少 DSH Notification 客户端请求头。',
  STORAGE_WRITE_FAILED: '无法保存通知设置，请检查数据目录是否可写。',
  INTERNAL_ERROR: '通知服务暂时无法完成该操作。',
  NOT_FOUND: '未找到请求的资源。',
  METHOD_NOT_ALLOWED: '不支持该请求方法。',
  AUDIO_EMPTY_PATH: '请输入 MP3 或 WAV 文件的完整路径。',
  AUDIO_INVALID_PATH: '音频路径无效。',
  AUDIO_NOT_ABSOLUTE: '请填写带盘符的完整本地文件路径。',
  AUDIO_UNSUPPORTED_EXTENSION: '仅支持 .wav 和 .mp3 文件。',
  AUDIO_NOT_FOUND: '找不到该音频文件，请检查路径。',
  AUDIO_UNREADABLE: '无法读取该音频文件。',
  AUDIO_NOT_A_FILE: '该路径不是文件。',
  AUDIO_TOO_SMALL: '音频文件内容不完整。',
  AUDIO_INVALID_FORMAT: '文件内容不是有效的 WAV 或 MP3。',
  AUDIO_PLAYER_UNAVAILABLE: '无法启动 Windows 音频播放组件。',
  AUDIO_START_TIMEOUT: '音频播放启动超时。',
  AUDIO_OPEN_TIMEOUT: '音频打开超时。',
  AUDIO_OPEN_FAILED: '音频无法打开。',
  AUDIO_DECODE_FAILED: '音频无法解码，文件可能已损坏。',
  AUDIO_PLAYBACK_FAILED: '音频播放失败。',
  AUDIO_INIT_FAILED: '音频组件初始化失败。',
  AUDIO_PLATFORM_UNSUPPORTED: '当前系统不支持此音频播放器。',
  AUDIO_MANAGER_DISPOSED: '音频播放器已停止。',
  SYSTEM_NOTIFICATIONS_DISABLED: 'Windows 系统通知已被关闭，请在系统设置中允许 DSH Notification 发送通知。',
  NOTIFICATION_SERVICE_UNAVAILABLE: 'Windows 通知服务当前不可用。',
  NOTIFICATION_WORKER_TIMEOUT: 'Windows 通知服务响应超时。',
  TOAST_FAILED: 'Windows 无法显示此通知。',
  NOTIFICATION_FAILED: '通知发送失败。',
  DISABLED: '通知功能当前已关闭。',
})

export function publicMessage(code) {
  return PUBLIC_MESSAGES[code] || '通知服务暂时无法完成该操作。'
}

function httpError(statusCode, code, message = publicMessage(code)) {
  const error = new Error(message)
  error.statusCode = statusCode
  error.code = code
  error.publicMessage = message
  return error
}

function sendJson(res, statusCode, payload, { head = false } = {}) {
  const body = Buffer.from(JSON.stringify(payload), 'utf8')
  res.writeHead(statusCode, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': String(body.length),
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  })
  res.end(head ? undefined : body)
}

async function readJsonBody(req) {
  const mediaType = String(req.headers['content-type'] || '').split(';', 1)[0].trim().toLowerCase()
  if (mediaType !== 'application/json') {
    throw httpError(415, 'UNSUPPORTED_MEDIA_TYPE')
  }
  if (String(req.headers['x-dsh-notification'] || '') !== '1') {
    throw httpError(403, 'MISSING_CLIENT_HEADER')
  }
  const chunks = []
  let size = 0
  let tooLarge = false
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY_BYTES) {
      tooLarge = true
      continue
    }
    chunks.push(chunk)
  }
  if (tooLarge) throw httpError(413, 'PAYLOAD_TOO_LARGE')
  if (size === 0) return {}
  let parsed
  try {
    parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw httpError(400, 'INVALID_JSON')
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw httpError(400, 'INVALID_JSON', '请求内容必须是 JSON 对象。')
  }
  return parsed
}

/**
 * Creates the HTTP handler registered on DSH's authenticated webServer.
 * It serves only JSON state/actions and four allowlisted PNG assets; it never
 * serves arbitrary files or the user's audio.
 */
export function createApiHandler({
  settings,
  audio,
  notificationManager,
  assetsDir,
  logger = null,
  version = VERSION,
}) {
  const stateSnapshot = async () => {
    const settingsState = settings.snapshot()
    return {
      ok: true,
      version,
      config: settingsState.config,
      runtime: await notificationManager.runtimeState(),
    }
  }

  const handler = async (req, res) => {
    try {
      let url
      try {
        url = new URL(req.url ?? '/', 'http://127.0.0.1')
      } catch {
        throw httpError(400, 'INVALID_JSON', '请求地址无效。')
      }
      const method = String(req.method ?? 'GET').toUpperCase()
      const pathname = url.pathname
      if (!pathname.startsWith(ROUTE_PREFIX)) throw httpError(404, 'NOT_FOUND')
      let rest = pathname.slice(ROUTE_PREFIX.length)
      if (rest.startsWith('/')) rest = rest.slice(1)
      if (rest.endsWith('/')) rest = rest.slice(0, -1)
      if (rest === '') throw httpError(404, 'NOT_FOUND')

      if (rest === 'state') {
        if (method !== 'GET' && method !== 'HEAD') throw httpError(405, 'METHOD_NOT_ALLOWED')
        sendJson(res, 200, await stateSnapshot(), { head: method === 'HEAD' })
        return
      }
      if (rest === 'config') {
        if (method !== 'POST') throw httpError(405, 'METHOD_NOT_ALLOWED')
        const patch = await readJsonBody(req)
        await settings.update(patch)
        // Changing the sound mode, reference, or volume takes effect promptly:
        // stop any preview still playing under the old values. The next preview
        // or notification uses the newly saved settings.
        if (Object.hasOwn(patch, 'soundMode') || Object.hasOwn(patch, 'audioPath') || Object.hasOwn(patch, 'volume')) {
          audio.stop()
        }
        sendJson(res, 200, { ...(await stateSnapshot()), saved: true })
        return
      }
      if (rest === 'preview') {
        if (method !== 'POST') throw httpError(405, 'METHOD_NOT_ALLOWED')
        const body = await readJsonBody(req)
        const config = settings.get()
        const reference = typeof body.audioPath === 'string' ? body.audioPath.trim() : config.audioPath
        const requestedVolume = typeof body.volume === 'number' && Number.isFinite(body.volume) ? body.volume : config.volume
        const volume = Math.max(0, Math.min(100, Math.round(requestedVolume)))
        const validation = await audio.validate(reference)
        if (!validation.valid) {
          const code = `AUDIO_${validation.reason || 'INVALID_FORMAT'}`
          throw httpError(400, code)
        }
        const playback = await audio.play(reference, volume)
        if (!playback?.ok) throw httpError(400, playback?.error || 'AUDIO_PLAYBACK_FAILED')
        sendJson(res, 200, {
          ok: true,
          playing: true,
          format: playback.format,
          durationMs: playback.durationMs ?? null,
          volume,
        })
        return
      }
      if (rest === 'preview/stop') {
        if (method !== 'POST') throw httpError(405, 'METHOD_NOT_ALLOWED')
        await readJsonBody(req)
        audio.stop()
        sendJson(res, 200, { ok: true, stopped: true })
        return
      }
      if (rest === 'test') {
        if (method !== 'POST') throw httpError(405, 'METHOD_NOT_ALLOWED')
        await readJsonBody(req)
        const outcome = await notificationManager.notify({
          kind: 'test',
          priority: NOTIFICATION_PRIORITY.test,
        })
        const entry = outcome?.entry ?? null
        if (outcome?.skipped) {
          sendJson(res, 200, {
            ok: false,
            code: outcome.reason || 'NOTIFICATION_FAILED',
            message: publicMessage(outcome.reason || 'NOTIFICATION_FAILED'),
          })
          return
        }
        if (entry?.toast === 'shown') {
          sendJson(res, 200, { ok: true, result: { entry } })
        } else {
          const code = entry?.reason || 'NOTIFICATION_FAILED'
          sendJson(res, 200, { ok: false, code, message: publicMessage(code), result: { entry } })
        }
        return
      }
      if (rest.startsWith('assets/')) {
        const name = rest.slice('assets/'.length)
        const contentType = ASSET_FILES[name]
        if (!Object.hasOwn(ASSET_FILES, name)) throw httpError(404, 'NOT_FOUND')
        if (method !== 'GET' && method !== 'HEAD') throw httpError(405, 'METHOD_NOT_ALLOWED')
        let bytes
        try {
          bytes = await readFile(path.join(assetsDir, name))
        } catch {
          throw httpError(404, 'NOT_FOUND')
        }
        res.writeHead(200, {
          'content-type': contentType,
          'content-length': String(bytes.length),
          'cache-control': 'private, max-age=3600',
          'x-content-type-options': 'nosniff',
        })
        res.end(method === 'HEAD' ? undefined : bytes)
        return
      }
      throw httpError(404, 'NOT_FOUND')
    } catch (error) {
      const statusCode = Number.isInteger(error?.statusCode) && error.statusCode >= 400 && error.statusCode <= 599
        ? error.statusCode
        : 500
      const code = typeof error?.code === 'string' && /^[A-Z0-9_]+$/.test(error.code) ? error.code : 'INTERNAL_ERROR'
      const message = typeof error?.publicMessage === 'string'
        ? error.publicMessage
        : statusCode === 500
          ? publicMessage('INTERNAL_ERROR')
          : publicMessage(code)
      if (statusCode >= 500) {
        try { logger?.warn?.(`[dsh-notification] API_ERROR ${code}`) } catch { /* logging is optional */ }
      }
      if (!res.headersSent) {
        sendJson(res, statusCode, { ok: false, code, message })
      } else {
        try { res.end() } catch { /* connection already closed */ }
      }
    }
  }

  return { handler, stateSnapshot }
}
