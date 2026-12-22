import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

export async function makeTempDir(prefix = 'dshn-') {
  const root = process.env.DSH_NOTIFICATION_TEST_ROOT || os.tmpdir()
  await mkdir(root, { recursive: true })
  return mkdtemp(path.join(root, prefix))
}

export async function removeTempDir(directory) {
  await rm(directory, { recursive: true, force: true, maxRetries: 4, retryDelay: 40 })
}

export function deferred() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => { resolve = res; reject = rej })
  return { promise, resolve, reject }
}

export async function waitFor(predicate, timeoutMs = 1500) {
  const deadline = Date.now() + timeoutMs
  while (!predicate()) {
    if (Date.now() > deadline) throw new Error('waitFor timed out')
    await new Promise((resolve) => setTimeout(resolve, 5))
  }
}
