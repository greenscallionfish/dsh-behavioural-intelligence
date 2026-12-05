const fs = require('fs');
const base = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase7\\';
function trace(f) {
  const ev = fs.readFileSync(base + f + '.jsonl', 'utf8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean);
  const out = [];
  for (const e of ev) {
    if (e.type === 'assistant/message') {
      const t = (e.data.message.content || []).filter(x => x.type === 'text').map(x => x.text).join('\n');
      if (t.trim()) out.push('ASSISTANT: ' + t.slice(0, 1200));
    } else if (e.type === 'tool/call') {
      const a = JSON.parse(e.data.arguments || '{}');
      const brief = a.file_path || a.command || '';
      out.push('TOOL ' + e.data.name + ': ' + String(brief).replace(/\s+/g, ' ').slice(0, 200));
    }
  }
  return out.join('\n\n');
}
const items = [['A', 'tmp-A-prev'], ['B', 'P7F-B']];
let seed = 31415;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
if (rnd() > 0.5) items.reverse();
const out = ['# P7-F 过程盲评包', '', '- 2 份完整操作轨迹（助手文本 + 工具调用），标签隐藏', ''];
const key = {};
items.forEach(([arm, f], i) => {
  const id = 'T' + (i + 1);
  key[id] = { arm, sample: f };
  out.push('---', '', '## ' + id, '', trace(f), '');
});
fs.writeFileSync(base + 'blind-p7d/p7f-process-packet.md', out.join('\n'));
fs.writeFileSync(base + 'blind-p7d/p7f-process-key.json', JSON.stringify(key, null, 2));
console.log(JSON.stringify(key));
