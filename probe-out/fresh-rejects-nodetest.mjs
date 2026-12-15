import { test } from 'node:test'
import assert from 'node:assert/strict'

const unhandled = []
process.on('unhandledRejection', (e) => {
  unhandled.push(String(e?.message))
  console.log('[unhandledRejection]', e?.message)
})

const asyncBoom = async () => { throw new TypeError('async boom') }
const syncBoom = () => { throw new TypeError('sync boom') }

test('1 value-form async fn, matching matcher', async () => {
  await assert.rejects(asyncBoom(), /async boom/)
})

test('2 value-form sync fn, matching matcher', async () => {
  await assert.rejects(syncBoom(), /sync boom/)
})

test('3 ref-form sync fn, matching matcher', async () => {
  await assert.rejects(syncBoom, /sync boom/)
})

test('4 async-arrow wrapping sync fn, matching matcher', async () => {
  await assert.rejects(async () => syncBoom(), /sync boom/)
})

test('5 value-form async fn, invalid matcher', async () => {
  await assert.rejects(asyncBoom(), 42)
})

test('6 value-form stored rejected promise, awaited before assert', async () => {
  const p = asyncBoom()
  await new Promise((r) => setTimeout(r, 20))
  await assert.rejects(p, /async boom/)
})

test('7 value-form non-promise return', async () => {
  await assert.rejects((() => 42)(), /boom/)
})

setTimeout(() => console.log('UNHANDLED COUNT:', unhandled.length), 200)
