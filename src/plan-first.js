/**
 * Plan-first enforcement (plugin-level, not prompt-level).
 *
 * Why this exists: R1.4 v3/v4 showed that prompt rules cannot control event
 * ORDER — the model calls tools first and narrates afterwards. This module
 * enforces the order at the tool boundary instead:
 *
 *   - only mutating tools (write/edit/apply_patch/pwsh) are gated;
 *   - a turn's first mutating call is denied once unless the model has already
 *     emitted a **visible text** block in this turn;
 *   - the denial is spent per turn, so the model can retry immediately and the
 *     session can never deadlock;
 *   - reading tools are never gated, so casual chat is unaffected.
 *
 * Narration is detected from committed session events. A session event looks
 * like `{ type, seq, time, data }`; for `assistant/message`, the message is at
 * `event.data.message` and its blocks at `event.data.message.content`. Older
 * shapes (`event.message`, `event.content`) are still accepted so the plugin
 * keeps working if a future DSH nests the payload differently.
 *
 * Only visible `text` blocks count as narration. A `reasoning` block is
 * internal thinking, not a stated plan, so it does not satisfy "say the plan
 * first". A text block that appears before the first `tool-call` block counts;
 * a text-only message counts for the rest of the turn.
 */

/** Tools whose invocation changes the workspace. */
const MUTATING = new Set(['write', 'edit', 'apply_patch', 'pwsh'])

/** Event types that may carry an assistant message. */
const ASSISTANT_EVENT = 'assistant/message'

/** Extract the content-block array from any event shape seen so far. */
function blocksOf(event) {
    if (!event || typeof event !== 'object') return []
    const data = event.data && typeof event.data === 'object' ? event.data : null
    const message = data && data.message && typeof data.message === 'object' ? data.message : (event.message || null)
    const candidates = [
        message && message.content,
        data && data.content,
        event.content,
        event,
    ]
    for (const candidate of candidates) {
        if (Array.isArray(candidate)) return candidate
    }
    return []
}

/** A visible, non-empty text block. Reasoning blocks do not count. */
function isVisibleText(block) {
    return !!block && typeof block === 'object' && block.type === 'text'
        && typeof block.text === 'string' && block.text.trim().length > 0
}

/** True when a visible text block appears before the first tool-call block. */
function spokeBeforeToolCall(blocks) {
    for (const block of blocks) {
        if (!block || typeof block !== 'object') continue
        if (block.type === 'tool-call') return false
        if (isVisibleText(block)) return true
    }
    return false
}

/** True when the message contains any non-empty visible text block at all. */
function hasNarration(blocks) {
    return blocks.some(isVisibleText)
}

export function createPlanFirst(scope, config) {
    const enabled = config.enabled !== false
    if (!enabled) return { dispose() { } }

    // Defensive: never break a tool batch if an API is missing after an upgrade.
    if (!scope || typeof scope.on !== 'function' || !scope.tools || typeof scope.tools.guard !== 'function') {
        return { dispose() { } }
    }

    const mutating = new Set(Array.isArray(config.mutatingTools) && config.mutatingTools.length > 0
        ? config.mutatingTools
        : [...MUTATING])
    const maxDenialsPerTurn = Number.isInteger(config.maxDenialsPerTurn) ? config.maxDenialsPerTurn : 1

    /** agentId -> { turn, narrated, denials } */
    const state = new Map()

    function stateFor(agentId) {
        let current = state.get(agentId)
        if (!current) {
            current = { turn: -1, narrated: false, denials: 0 }
            state.set(agentId, current)
        }
        return current
    }

    function resetTurn(agentId, turn) {
        const current = stateFor(agentId)
        if (current.turn !== turn) {
            current.turn = turn
            current.narrated = false
            current.denials = 0
        }
        return current
    }

    const disposers = []

    // Turn boundary: a new turn starts with no narration and no denials spent.
    disposers.push(scope.on('agent/pre-step', async (payload, next) => {
        try {
            if (payload && payload.agent && payload.agent.id !== undefined) {
                resetTurn(String(payload.agent.id), payload.turn)
            }
        } catch { /* never break the step for bookkeeping */ }
        return next()
    }))

    // Narration feed: committed assistant messages decide "spoke first".
    disposers.push(scope.on('session/event', (...args) => {
        try {
            const session = args[0]
            const event = args[1] || args[0]
            if (!event || event.type !== ASSISTANT_EVENT) return
            const blocks = blocksOf(event)
            if (blocks.length === 0) return
            const agentId = String(session && session.id !== undefined ? session.id : 'unknown')
            const data = event.data && typeof event.data === 'object' ? event.data : null
            const turn = data && typeof data.turn === 'number' ? data.turn : undefined
            const current = turn === undefined ? stateFor(agentId) : resetTurn(agentId, turn)
            if (spokeBeforeToolCall(blocks) || hasNarration(blocks)) current.narrated = true
        } catch { /* never break the append feed for bookkeeping */ }
    }))

    // The gate itself.
    disposers.push(scope.tools.guard((exec) => {
        try {
            const agentId = exec && exec.agent ? String(exec.agent.id) : 'unknown'
            const current = stateFor(agentId)
            if (!mutating.has(String(exec.name))) return undefined
            if (current.narrated) return undefined
            if (current.denials >= maxDenialsPerTurn) return undefined
            current.denials += 1
            return {
                reason: 'Plan first. Before touching files, state the 2-3 checks you will run '
                    + '(baseline of the current state, the smoke test after the change, one edge case), '
                    + 'then call this tool again. One sentence per check is enough. '
                    + '先给计划：动手改文件前，说明你要做的 2–3 项检查（当前状态基线、改后烟测、一个边界情形），'
                    + '然后重新发起这次工具调用；每项一句话即可。',
                info: { name: 'PlanFirstRequired', code: 'PLAN_FIRST', reason: 'no visible narration before mutation' },
            }
        } catch {
            return undefined
        }
    }))

    return {
        dispose() {
            for (const dispose of disposers.reverse()) {
                try { dispose() } catch { /* ignore teardown errors */ }
            }
            state.clear()
        },
    }
}
