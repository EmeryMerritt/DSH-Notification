import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { APP_NAME, APP_USER_MODEL_ID, ROUTE_PREFIX, VERSION } from './src/constants.js'
import { resolveDataDirectory } from './src/host/paths.js'
import { SettingsManager } from './src/host/settings-manager.js'
import { AudioManager, resolveWindowsPowerShell } from './src/host/audio-manager.js'
import { NotificationWorker } from './src/host/notification-worker.js'
import { NotificationManager } from './src/host/notification-manager.js'
import { attachEventListeners } from './src/host/event-listener.js'
import { createApiHandler } from './src/host/http-api.js'

// Verified against DSH 0.3.0-rc.4: the authenticated web carrier is available
// as ctx.webServer and exposes register({ kind: 'prefix', path, handler }).
export const inject = ['webServer']

/**
 * Host half of DSH Notification. No DSH core file, other plugin file, or
 * profile patch is modified. The bundle patch owns only this plugin's row.
 */
export async function apply(ctx) {
  const root = path.dirname(fileURLToPath(import.meta.url))
  const logger = ctx.logger ?? null
  const dataDirectory = resolveDataDirectory(process.env)
  const settings = new SettingsManager({
    file: path.join(dataDirectory, 'settings.json'),
    logger,
  })
  await settings.load()

  const powershellPath = resolveWindowsPowerShell(process.env)
  const assetsDir = path.join(root, 'assets')
  const characterIconPath = path.join(assetsDir, 'notification-fish-256.png')
  const genericIconPath = path.join(assetsDir, 'notification-bell-256.png')
  const audio = new AudioManager({
    helperPath: path.join(root, 'scripts', 'audio-player.ps1'),
    powershellPath,
    logger,
  })
  const worker = new NotificationWorker({
    scriptPath: path.join(root, 'scripts', 'notification-worker.ps1'),
    powershellPath,
    appUserModelId: APP_USER_MODEL_ID,
    displayName: APP_NAME,
    registrationIconPath: characterIconPath,
    logger,
  })
  const notificationManager = new NotificationManager({
    settings,
    audio,
    worker,
    logger,
    characterIconPath,
    genericIconPath,
    diagnosticsFile: path.join(dataDirectory, 'diagnostics.jsonl'),
  })

  ctx.effect(() => attachEventListeners(ctx, { settings, notificationManager }))

  const api = createApiHandler({
    settings,
    audio,
    notificationManager,
    assetsDir,
    logger,
    version: VERSION,
  })
  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: ROUTE_PREFIX,
    handler: api.handler,
  }))

  ctx.effect(() => () => {
    notificationManager.dispose()
    audio.dispose()
    worker.dispose()
  })

  // Start the native worker once in the background; if it cannot start, the
  // Host and all DSH sessions continue normally and the UI reports a warning.
  void notificationManager.start()
  try { logger?.info?.('[dsh-notification] plugin ready') } catch { /* logging is optional */ }
}
