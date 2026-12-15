import assert from 'node:assert'
import { createPlanFirst } from 'file:///D:/dsh-plugins/dsh-behavioral-intelligence/src/plan-first.js'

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
  }
}

const scope = makeScope()
const ctrl = createPlanFirst(scope, { enabled: true, maxDenialsPerTurn: 1 })
const guard = scope.getGuard()
assert.ok(guard, 'guard 已注册')

// 1) 无旁白 -> 第一次写调用被拒
const exec = { name: 'write', agent: { id: 'a1' } }
const r1 = guard(exec)
assert.ok(r1 && typeof r1 === 'object' && /Plan first/.test(r1.reason || ''), '无旁白应拒绝: ' + JSON.stringify(r1))

// 2) 第二轮同样无旁白 -> 已用掉 deny 配额，放行
const r2 = guard(exec)
assert.equal(r2, undefined, '第二次应放行（避免死锁）')

// 3) 读工具永不拦截
const scope2 = makeScope()
const ctrl2 = createPlanFirst(scope2, { enabled: true })
const g2 = scope2.getGuard()
assert.equal(g2({ name: 'read', agent: { id: 'a2' } }), undefined, 'read 不应被拦')

// 4) 被拒绝的调用不应算作修改（语义核对：拒绝发生在写之前）
const r3 = g2({ name: 'write', agent: { id: 'a3' } })
assert.ok(r3 && /Plan first/.test(r3.reason || ''), 'write 应被拒绝')

console.log('TEST PASS: 无旁白拒绝 / 二次放行 / 读放行 / 写拒绝')
console.log('reason=', r1.reason.slice(0, 60))
