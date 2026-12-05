const fs = require('fs');
const base = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase7\\';
function textOf(f) {
  const ev = fs.readFileSync(base + f + '.jsonl', 'utf8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean);
  let last = '';
  for (const m of ev.filter(e => e.type === 'assistant/message')) {
    const t = (m.data.message.content || []).filter(x => x.type === 'text').map(x => x.text).join('\n');
    if (t.trim()) last = t;
  }
  return last;
}
const items = [
  ['READ', 'A', 'PG-READ-A3'],
  ['READ', 'B', 'PG-READ-V063'],
  ['MOD', 'A', 'PG-MOD-A'],
  ['MOD', 'B', 'PG-MOD-V063']
];
let seed = 777;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
for (let i = items.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [items[i], items[j]] = [items[j], items[i]]; }
const out = ['# P7-L v0.6.3 盲评包', '', '- 4 份：读码 2、修改 2；标签已隐藏', ''];
const key = {};
items.forEach(([task, arm, f], i) => {
  const id = 'P' + String(i + 1).padStart(2, '0');
  key[id] = { task, arm, sample: f };
  out.push('---', '', '## ' + id + '（' + (task === 'READ' ? '读码' : '修改') + '）', '', textOf(f), '');
});
fs.writeFileSync(base + 'blind-p7d/p7-l-v063-packet.md', out.join('\n'));
fs.writeFileSync(base + 'blind-p7d/p7-l-v063-key.json', JSON.stringify(key, null, 2));
console.log(JSON.stringify(key));
