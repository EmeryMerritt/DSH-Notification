export const PACKAGE_NAME = 'dsh-notification'
export const VERSION = '1.0.0'
export const APP_NAME = 'DSH Notification'
export const APP_USER_MODEL_ID = 'DSH.Notification'
export const ROUTE_PREFIX = '/api/dsh-notification'

/** User-visible messages for event-driven notifications. Test copy is deliberately distinct. */
export const NOTIFICATION_MESSAGES = Object.freeze({
  turn: Object.freeze({
    title: 'DSH · 任务完成',
    body: '本轮工作已经完成，等待你的下一步指令。',
  }),
  confirm: Object.freeze({
    title: 'DSH · 等待确认',
    body: '当前任务需要你的确认才能继续执行。',
  }),
  test: Object.freeze({
    title: 'DSH · 测试通知',
    body: '通知测试已送达。你可以在设置中调整提醒方式与音效。',
  }),
})

export const NOTIFICATION_PRIORITY = Object.freeze({
  turn: 10,
  test: 20,
  confirm: 30,
})
