export const SOUND_MODES = Object.freeze(['default', 'custom', 'mute'])
export const DEFAULT_CONFIG = Object.freeze({
  enabled: true,
  notifyTurn: true,
  notifyConfirm: true,
  soundMode: 'default',
  audioPath: '',
  volume: 70,
  showIcon: true,
  useCharacterIcon: true,
})

const BOOLEAN_KEYS = ['enabled', 'notifyTurn', 'notifyConfirm', 'showIcon', 'useCharacterIcon']
const ALL_KEYS = Object.freeze([...Object.keys(DEFAULT_CONFIG)])
const MAX_PATH_LENGTH = 4096

export class ConfigError extends Error {
  constructor(message) {
    super(message)
    this.name = 'ConfigError'
    this.code = 'INVALID_CONFIG'
    this.statusCode = 400
  }
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function cleanPath(value) {
  return value.trim()
}

/** Validate and sanitize one field for a config patch. Throws ConfigError without echoing values. */
export function validatePatch(current, patch) {
  if (!isPlainObject(patch)) throw new ConfigError('A configuration patch must be a JSON object.')
  const next = { ...current }
  for (const key of Object.keys(patch)) {
    if (!ALL_KEYS.includes(key)) throw new ConfigError(`Unknown configuration field: ${String(key).slice(0, 40)}.`)
    const value = patch[key]
    if (BOOLEAN_KEYS.includes(key)) {
      if (typeof value !== 'boolean') throw new ConfigError(`${key} must be a boolean.`)
      next[key] = value
    } else if (key === 'soundMode') {
      if (typeof value !== 'string' || !SOUND_MODES.includes(value)) {
        throw new ConfigError('soundMode must be "default", "custom", or "mute".')
      }
      next[key] = value
    } else if (key === 'volume') {
      if (typeof value !== 'number' || !Number.isFinite(value)) throw new ConfigError('volume must be a number from 0 to 100.')
      next[key] = Math.max(0, Math.min(100, Math.round(value)))
    } else if (key === 'audioPath') {
      if (typeof value !== 'string' || value.length > MAX_PATH_LENGTH || /[\u0000-\u001f]/.test(value)) {
        throw new ConfigError('audioPath must be a plain local file path.')
      }
      next[key] = cleanPath(value)
    }
  }
  return next
}

/**
 * Recover a stored document. Invalid fields fall back independently to defaults;
 * their offending values never enter an error message or log.
 */
export function normalizeStoredConfig(raw) {
  const issues = []
  const config = { ...DEFAULT_CONFIG }
  if (!isPlainObject(raw)) {
    return { config, issues: ['INVALID_DOCUMENT'] }
  }
  for (const key of BOOLEAN_KEYS) {
    if (typeof raw[key] === 'boolean') config[key] = raw[key]
    else if (raw[key] !== undefined) issues.push(`INVALID_${key}`)
  }
  if (SOUND_MODES.includes(raw.soundMode)) config.soundMode = raw.soundMode
  else if (raw.soundMode !== undefined) issues.push('INVALID_soundMode')
  if (typeof raw.volume === 'number' && Number.isFinite(raw.volume)) {
    const volume = Math.max(0, Math.min(100, Math.round(raw.volume)))
    if (volume !== raw.volume) issues.push('CLAMPED_volume')
    config.volume = volume
  } else if (raw.volume !== undefined) {
    issues.push('INVALID_volume')
  }
  if (typeof raw.audioPath === 'string' && raw.audioPath.length <= MAX_PATH_LENGTH && !/[\u0000-\u001f]/.test(raw.audioPath)) {
    config.audioPath = cleanPath(raw.audioPath)
  } else if (raw.audioPath !== undefined) {
    issues.push('INVALID_audioPath')
  }
  return { config, issues }
}

export function cloneConfig(config) {
  return { ...config }
}
