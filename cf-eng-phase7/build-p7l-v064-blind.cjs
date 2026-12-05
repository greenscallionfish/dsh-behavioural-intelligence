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
const items = [['A', 'PH-READ-A'], ['B', 'PH-READ-V064']];
let seed = 424242;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
if (rnd() > 0.5) items.reverse();
const out = ['# P7-L v0.6.4 盲评包', '', '- 2 份读码回答；标签隐藏', ''];
const key = {};
items.forEach(([arm, f], i) => {
  const id = 'Q' + String(i + 1);
  key[id] = { arm, sample: f };
  out.push('---', '', '## ' + id, '', textOf(f), '');
});
fs.writeFileSync(base + 'blind-p7d/p7-l-v064-packet.md', out.join('\n'));
fs.writeFileSync(base + 'blind-p7d/p7-l-v064-key.json', JSON.stringify(key, null, 2));
console.log(JSON.stringify(key));
