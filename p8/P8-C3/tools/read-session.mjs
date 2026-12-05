// 读取 DSH session（多帧 zstd，按魔数切帧）。只读。
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { zstdDecompressSync } from 'node:zlib'

const ROOT = 'C:/Users/44762/.dsh/sessions/--D-dsh-codex-behavioural-intelligence--'
const MAGIC = Buffer.from([0x28, 0xb5, 0x2f, 0xfd])

function frames(buf) {
  const idx = []
  let from = 0
  for (;;) {
    const i = buf.indexOf(MAGIC, from)
    if (i < 0) break
    idx.push(i)
    from = i + 4
  }
  const out = []
  for (let k = 0; k < idx.length; k++) {
    const start = idx[k]
    const end = k + 1 < idx.length ? idx[k + 1] : buf.length
    out.push(buf.subarray(start, end))
  }
  return out
}

function decode(buf) {
  const parts = frames(buf)
  let text = ''
  let ok = 0
  let bad = 0
  for (const part of parts) {
    try { text += zstdDecompressSync(part).toString('utf8'); ok++ }
    catch { bad++ }
  }
  return { text, frames: parts.length, ok, bad }
}

const dirs = readdirSync(ROOT).filter((d) => d.startsWith('session-'))
const limit = Number(process.argv[2] ?? 6)
const rows = []

for (const d of dirs) {
  const f = join(ROOT, d, 'session.v4.jsonl.zstd')
  if (!existsSync(f)) continue
  const size = statSync(f).size
  if (size > 3_000_000) { rows.push({ id: d.slice(0, 18), size, note: 'too-big' }); continue }
  const { text, frames: nf, ok, bad } = decode(readFileSync(f))
  const lines = text.split('\n').filter((l) => l.trim())
  let user = 0, asst = 0, firstUser = ''
  for (const line of lines) {
    let j
    try { j = JSON.parse(line) } catch { continue }
    const s = JSON.stringify(j)
    if (/"role":"user"/.test(s)) { user++; if (!firstUser) { const m = s.match(/"text":"((?:[^"\\]|\\.){0,100})/); firstUser = m ? m[1] : '' } }
    if (/"role":"assistant"/.test(s)) asst++
  }
  rows.push({ id: d.slice(0, 18), size, frames: nf, ok, bad, lines: lines.length, user, asst, firstUser })
}

rows.sort((a, b) => b.size - a.size)
for (const r of rows.slice(0, limit)) console.log(JSON.stringify(r))
console.log('total=' + rows.length)
