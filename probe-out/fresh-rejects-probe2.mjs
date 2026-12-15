import assert from 'node:assert/strict'

console.log('node', process.version)

const syncBoom = () => { throw new TypeError('sync boom') }
const asyncBoom = async () => { throw new TypeError('async boom') }

function show(label, e) {
  console.log(label, '=>', e.constructor.name, '| code=', e.code, '| name=', e.name, '| msg=', String(e.message).split('\n')[0])
  console.log('    stack[0..2]:', String(e.stack).split('\n').slice(0, 3).join(' // '))
}

// ref form, sync throw, matching matcher
try { await assert.rejects(syncBoom, /boom/); console.log('A ref syncBoom /boom/ PASS') }
catch (e) { show('A ref syncBoom /boom/', e) }

// ref form, sync throw, non-matching matcher
try { await assert.rejects(syncBoom, /nope/); console.log('B ref syncBoom /nope/ PASS') }
catch (e) { show('B ref syncBoom /nope/', e) }

// ref form, sync throw, TypeError class
try { await assert.rejects(syncBoom, TypeError); console.log('C ref syncBoom TypeError PASS') }
catch (e) { show('C ref syncBoom TypeError', e) }

// arrow form, sync throw
try { await assert.rejects(() => syncBoom(), /boom/); console.log('D arrow syncBoom /boom/ PASS') }
catch (e) { show('D arrow syncBoom /boom/', e) }

// async arrow form, sync throw
try { await assert.rejects(async () => syncBoom(), /boom/); console.log('E async-arrow syncBoom /boom/ PASS') }
catch (e) { show('E async-arrow syncBoom /boom/', e) }

// value form, sync throw with matcher (does matcher run?)
let matcherRan = false
try {
  await assert.rejects(syncBoom(), () => { matcherRan = true; return true })
  console.log('F value syncBoom matcher PASS')
} catch (e) {
  show('F value syncBoom matcher', e)
}
console.log('   F matcherRan =', matcherRan)

// bad matcher on value form: orphan rejection?
process.on('unhandledRejection', (e) => {
  console.log('UNHANDLED:', e.name, e.message)
})
try {
  const p = assert.rejects(asyncBoom(), 42)
  p.catch((e) => show('G value asyncBoom bad-matcher', e))
} catch (e) {
  show('G sync-throw from assert.rejects', e)
}
await new Promise((r) => setTimeout(r, 50))

// bad matcher on fn form: does assert.rejects throw synchronously before calling fn?
let fnCalled = false
try {
  const p = assert.rejects(() => { fnCalled = true; return asyncBoom() }, 42)
  p.catch((e) => show('H fn-form bad-matcher', e))
} catch (e) {
  show('H sync-throw from assert.rejects', e)
}
await new Promise((r) => setTimeout(r, 50))
console.log('   H fnCalled =', fnCalled)
