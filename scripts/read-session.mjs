/**
 * Read the last N assistant answers from a DSH session file.
 *
 * Records are `{ type, seq, time, data: { message: { content: [...] } } }`.
 * Content parts are typed - only `text` parts are the answer; `reasoning`
 * parts are the model's private scratch and are shown separately.
 */
import fs from 'node:fs'
import zlib from 'node:zlib'

const file = process.argv[2]
const wantRaw = Number(process.argv[3] ?? 4)
const want = Number.isFinite(wantRaw) && wantRaw > 0 ? wantRaw : 4

const buf = fs.readFileSync(file)
const MAGIC = [0x28, 0xb5, 0x2f, 0xfd]
const starts = []
for (let i = 0; i + 3 < buf.length; i += 1) {
  if (buf[i] === MAGIC[0] && buf[i + 1] === MAGIC[1] && buf[i + 2] === MAGIC[2] && buf[i + 3] === MAGIC[3]) starts.push(i)
}

let text = ''
for (let k = 0; k < starts.length; k += 1) {
  const from = starts[k]
  const to = k + 1 < starts.length ? starts[k + 1] : buf.length
  try {
    text += zlib.zstdDecompressSync(buf.subarray(from, to)).toString('utf8')
  } catch {
    // skip a frame that will not decompress
  }
}

const records = []
for (const line of text.split('\n')) {
  const trimmed = line.trim()
  if (trimmed.length === 0) continue
  try {
    records.push(JSON.parse(trimmed))
  } catch {
    // ignore partial trailing lines
  }
}

function parts(record) {
  const content = record?.data?.message?.content ?? record?.message?.content
  if (typeof content === 'string') return [{ type: 'text', text: content }]
  if (Array.isArray(content)) return content
  return []
}

function join(record, wanted) {
  return parts(record)
    .filter(part => part?.type === wanted)
    .map(part => part.text ?? '')
    .join('\n')
    .trim()
}

const assistants = records.filter(record => record.type === 'assistant/message')
const users = records.filter(record => record.type === 'user/message')

console.log(`records=${records.length} assistant=${assistants.length} user=${users.length}`)

const tailA = assistants.slice(-want)
const tailU = users.slice(-want)

for (let i = 0; i < tailA.length; i += 1) {
  const userText = tailU[i] ? join(tailU[i], 'text') : ''
  const answer = join(tailA[i], 'text')
  console.log(`\n${'='.repeat(70)}`)
  console.log(`USER: ${userText.slice(0, 300)}`)
  console.log(`TURN: ${tailA[i]?.data?.turn ?? '?'}`)
  console.log(`--- ANSWER ---`)
  console.log(answer.slice(0, 3000))
}
