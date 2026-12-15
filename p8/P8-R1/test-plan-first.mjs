import assert from 'node:assert'
// Relative import: always tests the tree the file lives in (repo or cloned release),
// never the installed copy in D:\dsh-plugins.
import { createPlanFirst } from '../../src/plan-first.js'

function makeScope() {
  const handlers = {}
  let guardFn = null
  return {
    handlers,
    on(name, fn) { handlers[name] = fn; return () => {} },
    tools: {
      guard(fn) { guardFn = fn; return () => { guardFn = null } },
    },
    getGuard() { return guardFn },
    emitLocal(name, ...args) { return handlers[name]?.(...args) },
  }
}

function event(turn, blocks) {
  return { type: 'assistant/message', seq: 1, time: 0, data: { turn, step: 1, message: { role: 'assistant', content: blocks }, stream: [] } }
}

const scope = makeScope()
createPlanFirst(scope, { enabled: true, maxDenialsPerTurn: 1 })
const guard = scope.getGuard()
assert.ok(guard, 'guard 已注册')
const write = { name: 'write', agent: { id: 'a1' } }

// 1) 无旁白 -> 第一次写调用被拒
const r1 = guard(write)
assert.ok(r1 && typeof r1 === 'object' && /Plan first/.test(r1.reason || ''), '无旁白应拒绝: ' + JSON.stringify(r1))
// 2) 同 turn 第二次 -> 已用掉配额，放行（防死锁）
assert.equal(guard(write), undefined, '第二次应放行')
// 3) 读工具永不拦截
assert.equal(guard({ name: 'read', agent: { id: 'a1' } }), undefined, 'read 不应被拦')

// 4) 真实 DSH 形状：data.message.content = [reasoning, text, tool-call] -> 有可见旁白 -> 直接放行
const scopeB = makeScope()
createPlanFirst(scopeB, { enabled: true })
scopeB.emitLocal('agent/pre-step', { agent: { id: 'b1' }, turn: 2 }, async () => undefined)
scopeB.emitLocal('session/event', { id: 'b1' }, event(2, [
  { type: 'reasoning', text: 'thinking...' },
  { type: 'text', text: '我先说明两项检查：基线、烟测。' },
  { type: 'tool-call', id: 'c1', name: 'write', arguments: '{}' },
]))
assert.equal(scopeB.getGuard()({ name: 'write', agent: { id: 'b1' } }), undefined, '有可见旁白应放行')

// 5) 仅有 reasoning + tool-call -> reasoning 不算旁白 -> 拒绝
const scopeC = makeScope()
createPlanFirst(scopeC, { enabled: true })
scopeC.emitLocal('agent/pre-step', { agent: { id: 'c1' }, turn: 1 }, async () => undefined)
scopeC.emitLocal('session/event', { id: 'c1' }, event(1, [
  { type: 'reasoning', text: '让我想想...' },
  { type: 'tool-call', id: 'c2', name: 'pwsh', arguments: '{}' },
]))
const den = scopeC.getGuard()({ name: 'pwsh', agent: { id: 'c1' } })
assert.ok(den && /Plan first/.test(den.reason || ''), '只有 reasoning 应被拒')

// 6) 旧形状 event.message.content 仍兼容
const scopeD = makeScope()
createPlanFirst(scopeD, { enabled: true })
scopeD.emitLocal('agent/pre-step', { agent: { id: 'd1' }, turn: 1 }, async () => undefined)
scopeD.emitLocal('session/event', { id: 'd1' }, {
  type: 'assistant/message',
  message: { content: [{ type: 'text', text: '计划如下' }, { type: 'tool-call', id: 'c3' }] },
})
assert.equal(scopeD.getGuard()({ name: 'write', agent: { id: 'd1' } }), undefined, '旧形状应兼容')

// 7) 新 turn 重置旁白：上一 turn 的 text 不延续
scopeB.emitLocal('agent/pre-step', { agent: { id: 'b1' }, turn: 3 }, async () => undefined)
const again = scopeB.getGuard()({ name: 'write', agent: { id: 'b1' } })
assert.ok(again && /Plan first/.test(again.reason || ''), '新 turn 应重新检查')

// 8) 无 tools 服务 / 无 on -> 不抛错，返回 dispose
const bare = { tools: {}, on() { return () => {} } }
const bareCtrl = createPlanFirst(bare, { enabled: true })
assert.equal(typeof bareCtrl.dispose, 'function', '缺 API 时应降级不抛错')

// 9) 畸形事件不抛错
scopeC.emitLocal('session/event', null, { type: 'assistant/message', data: { message: { content: 'not-array' } } })
scopeC.emitLocal('session/event', { id: 'c1' }, { type: 'assistant/message', data: null })
assert.ok(true, '畸形事件不抛错')

console.log('TEST PASS: 无旁白拒绝 / 二次放行 / 读放行 / 真实事件形状识别 / 仅 reasoning 拒绝 / 旧形状兼容 / 跨 turn 重置 / 缺 API 降级 / 畸形事件安全')
