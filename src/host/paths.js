import { existsSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

/**
 * Prefer explicit override, then the requested I:\LIFECRAFT data root on this
 * workstation, then the platform user-data directory for other installations.
 */
export function resolveDataDirectory(env = process.env, platform = process.platform) {
  if (typeof env.DSH_NOTIFICATION_DATA_DIR === 'string' && env.DSH_NOTIFICATION_DATA_DIR.trim() !== '') {
    return path.resolve(env.DSH_NOTIFICATION_DATA_DIR.trim())
  }
  if (platform === 'win32' && existsSync('I:\\LIFECRAFT\\plugin')) {
    return 'I:\\LIFECRAFT\\data\\dsh-notification'
  }
  const base = platform === 'win32'
    ? (env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'))
    : (env.XDG_DATA_HOME || path.join(os.homedir(), '.local', 'share'))
  return path.join(base, 'DSH-Notification')
}
