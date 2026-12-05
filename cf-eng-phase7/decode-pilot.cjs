const fs = require('fs');
const crypto = require('crypto');
const base = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase7\\';
const [a, b] = process.argv.slice(2);
for (const f of [a, b]) {
  const ev = fs.readFileSync(base + f + '.jsonl', 'utf8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean);
  let sys = '';
  for (const m of ev.filter(e => e.type === 'system/message')) {
    for (const x of (m.data.message.content || [])) if (x.type === 'text') sys += x.text + '\n';
  }
  let last = '';
  for (const m of ev.filter(e => e.type === 'assistant/message')) {
    const t = (m.data.message.content || []).filter(x => x.type === 'text').map(x => x.text).join('\n');
    if (t.trim()) last = t;
  }
  const hash = crypto.createHash('sha256').update(sys).digest('hex').toUpperCase();
  console.log('===', f);
  console.log('hash=' + hash.slice(0, 16), 'V061=' + sys.includes('read phase'), 'len=' + last.length);
  console.log(last);
}
