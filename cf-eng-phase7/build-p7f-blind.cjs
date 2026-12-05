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
const items = [['A', 'tmp-A-prev'], ['B', 'P7F-B']];
let seed = 9091;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
if (rnd() > 0.5) items.reverse();
const out = ['# P7-F 盲评包', '', '- 2 份完整工程会话最终回答；标签隐藏', ''];
const key = {};
items.forEach(([arm, f], i) => {
  const id = 'R' + (i + 1);
  key[id] = { arm, sample: f };
  out.push('---', '', '## ' + id, '', textOf(f), '');
});
fs.writeFileSync(base + 'blind-p7d/p7f-packet.md', out.join('\n'));
fs.writeFileSync(base + 'blind-p7d/p7f-key.json', JSON.stringify(key, null, 2));
console.log(JSON.stringify(key));
