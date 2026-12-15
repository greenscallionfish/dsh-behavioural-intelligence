import assert from 'node:assert/strict'

console.log('node', process.version)

const asyncBoom = async () => { throw new TypeError('async boom') }
const syncBoom = () => { throw new TypeError('sync boom') }
const returns42 = () => 42
const resolves = async () => 'ok'

const rows = []
process.on('unhandledRejection', (e) => {
  rows.push(['   unhandledRejection seen', e?.name + ': ' + e?.message])
})

async function probe(label, make) {
  let p
  let syncErr = null
  try {
    p = make()
  } catch (e) {
    syncErr = e
  }
  if (syncErr) {
    rows.push([label, 'SYNC-THROW', syncErr.name + ': ' + syncErr.message])
    return
  }
  try {
    await p
    rows.push([label, 'PASS', ''])
  } catch (e) {
    rows.push([label, 'FAIL', e.name + ': ' + e.message])
  }
}

await probe('value  asyncBoom() + /boom/', () => assert.rejects(asyncBoom(), /boom/))
await probe('ref    asyncBoom   + /boom/', () => assert.rejects(asyncBoom, /boom/))
await probe('value  syncBoom()  + /boom/', () => assert.rejects(syncBoom(), /boom/))
await probe('ref    syncBoom    + /boom/', () => assert.rejects(syncBoom, /boom/))
await probe('value  returns42()', () => assert.rejects(returns42()))
await probe('ref    returns42  ', () => assert.rejects(returns42))
await probe('value  resolves()', () => assert.rejects(resolves()))

// bad matcher: does the argument promise become an orphan rejection?
const r1 = assert.rejects(asyncBoom(), 42)
r1.catch(() => {})
await new Promise((r) => setTimeout(r, 20))

for (const r of rows) console.log(r.join(' | '))
