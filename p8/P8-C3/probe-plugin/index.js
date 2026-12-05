/**
 * P8-C3.3.4 探针 v2：storageDomain 持久化 + 文件回退。
 *
 * 链路：defineDomain → storageDomain.open → table.put/get → close
 * 回退：open/put 失败时退回 state.json，并在 probe-status.json 里如实记录
 *       （回退成功 ≠ storageDomain 成功，两条路径分别验收）
 *
 * 状态写入约定：domain 为空时用 state.json 的内容做一次 put 播种；
 * 之后一律以 domain 为准（state.json 只在回退路径里被读）。
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { z } from 'zod'
import { defineDomain, domainTable } from '@deepseek-ai/dsh-storage-domain'

export const name = 'p8-state-probe'
export const inject = ['systemPrompt']

const KEY = 'current'
const STATE_FILE = new URL('./state.json', import.meta.url)
const STATUS_FILE = new URL('./probe-status.json', import.meta.url)

const spec = defineDomain({
  name: 'p8_probe',
  version: 1,
  tables: {
    state: domainTable(z.object({
      state: z.string(),
      text: z.string(),
      updatedAt: z.string(),
    })),
  },
})

function readFileState() {
  try {
    const parsed = JSON.parse(readFileSync(STATE_FILE, 'utf8'))
    return {
      state: typeof parsed?.state === 'string' ? parsed.state : 'unset',
      text: typeof parsed?.text === 'string' ? parsed.text : '',
    }
  }
  catch {
    return null
  }
}

function render(rec) {
  const tail = rec.text ? `。${rec.text}` : '。'
  return `当前状态=${rec.state}${tail}`
}

function writeStatus(obj) {
  try { writeFileSync(STATUS_FILE, JSON.stringify(obj, null, 2)) } catch { }
}

export function apply(ctx) {
  const initialFile = readFileState()
  let lastKnown = initialFile ? { state: initialFile.state, text: initialFile.text } : null
  let cached = render(initialFile || { state: 'unset', text: '' })
  let handle = null

  ctx.effect(() => {
    let disposed = false
    const started = Date.now()
    writeStatus({ path: 'pending', fallback: false, error: null, at: new Date().toISOString() })

    ;(async () => {
      const storage = typeof ctx.get === 'function' ? ctx.get('storageDomain') : ctx.storageDomain
      if (!storage || typeof storage.open !== 'function') {
        writeStatus({ path: 'file', fallback: true, error: 'storageDomain unavailable', at: new Date().toISOString() })
        return
      }
      let domain = null
      try {
        domain = await storage.open(spec)
        if (disposed) { try { domain.close() } catch { } ; return }
        handle = domain

        const table = domain.table('state')
        let rec = table.get(KEY)
        let seeded = false
        if (!rec) {
          const seed = lastKnown || { state: 'unset', text: '' }
          rec = { state: seed.state, text: seed.text, updatedAt: new Date().toISOString() }
          await table.put(KEY, rec)
          seeded = true
        }
        const back = table.get(KEY)
        if (back) { lastKnown = { state: back.state, text: back.text } }
        cached = render(back ?? rec)
        writeStatus({
          path: 'storageDomain',
          fallback: false,
          error: null,
          seeded,
          value: back ?? rec,
          openMs: Date.now() - started,
          at: new Date().toISOString(),
        })
      }
      catch (e) {
        const msg = (e && (e.code || e.message)) || String(e)
        writeStatus({ path: 'file', fallback: true, error: String(msg), at: new Date().toISOString() })
        cached = render(readFileState())
        if (domain) { try { domain.close() } catch { } }
      }
    })()

    return () => {
      disposed = true
      if (handle) { try { handle.close() } catch { } ; handle = null }
    }
  })

  // 最小写入路径：每次装配时若 state.json 与上一次读到的不同，就把新值写进 domain。
  // 这样「改文件 → 下一轮生效并持久化」可测；domain 为空时仍以播种前的文件值为准。
  ctx.systemPrompt.variable('p8_state', () => {
    const now = readFileState()
    if (now && (!lastKnown || now.state !== lastKnown.state || now.text !== lastKnown.text)) {
      lastKnown = { state: now.state, text: now.text }
      cached = render(now)
      if (handle) {
        const rec = { state: now.state, text: now.text, updatedAt: new Date().toISOString() }
        try {
          Promise.resolve(handle.table('state').put(KEY, rec)).then(() => {
            writeStatus({ path: 'storageDomain', fallback: false, error: null, wrote: rec, at: new Date().toISOString() })
          }).catch((e) => {
            writeStatus({ path: 'file', fallback: true, error: String((e && e.message) || e), at: new Date().toISOString() })
          })
        }
        catch (e) {
          writeStatus({ path: 'file', fallback: true, error: String((e && e.message) || e), at: new Date().toISOString() })
        }
      }
    }
    return cached
  })
}
