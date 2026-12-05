/**
 * P8-C3.3.5 只读探针。
 *
 * 唯一职责：证明 agent/pre-step 在运行时确实能拿到当前请求上下文。
 *
 * 严格禁止（owner 划定）：
 * - 修改人格状态；写入 storageDomain；注入或修改 Prompt；判定 brief/normal/verbose；
 * - 影响模型执行流程；修改正式 profile。
 *
 * 隐私：不记录任何消息正文，只记录结构（角色、字段名、长度）与「哨兵串是否出现」的布尔值。
 */
import { appendFileSync } from 'node:fs'

export const name = 'p8-pre-step-probe'

const SENTINEL = 'P8_PROBE_SENTINEL_20261205'
const LOG = new URL('./pre-step-log.jsonl', import.meta.url)

function textOf(message) {
  try {
    return JSON.stringify(message?.content ?? message ?? '')
  }
  catch {
    return ''
  }
}

function describe(message) {
  const text = textOf(message)
  return {
    keys: message && typeof message === 'object' ? Object.keys(message).slice(0, 8) : [],
    role: message?.role ?? message?.type ?? null,
    chars: text.length,
    hasSentinel: text.includes(SENTINEL),
  }
}

export function apply(ctx) {
  ctx.on('agent/pre-step', async (payload, next) => {
    try {
      const messages = Array.isArray(payload?.messages) ? payload.messages : []
      const record = {
        ts: new Date().toISOString(),
        profile: process.env.DSH_PROFILE ?? null,
        profileDir: (process.env.DSH_PROFILE_DIR ?? "").split(/[\\\\/]/).pop() || null,
        cwd: process.cwd(),
        event: 'agent/pre-step',
        agentId: payload?.agent?.id ?? payload?.agent?.sessionId ?? null,
        turn: payload?.turn ?? null,
        step: payload?.step ?? null,
        signal: payload?.signal ? String(payload.signal.constructor?.name ?? typeof payload.signal) : null,
        aborted: payload?.signal?.aborted ?? null,
        modelSelection: payload?.modelSelection ? {
          provider: payload.modelSelection.provider ?? null,
          model: payload.modelSelection.model ?? null,
        } : null,
        messageCount: messages.length,
        messages: messages.slice(0, 4).map(describe),
        sentinelSeen: messages.some((m) => textOf(m).includes(SENTINEL)),
      }
      appendFileSync(LOG, JSON.stringify(record) + '\n')
    }
    catch (e) {
      try {
        appendFileSync(LOG, JSON.stringify({ ts: new Date().toISOString(), event: 'probe-error', error: String((e && e.message) || e) }) + '\n')
      }
      catch { }
    }
    // 只观察：原样交回，不改变批次、不改变流程
    return next()
  })
}
