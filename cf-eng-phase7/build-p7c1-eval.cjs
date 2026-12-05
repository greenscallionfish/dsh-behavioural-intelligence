const fs = require('fs');
const base = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase7\\';
const map = [
  ['D1', 'A', 'p7c1/A1-simple-1plus1.md', null],
  ['D1', 'B', null, 'P7C1-B1'],
  ['D2', 'A', 'p7c1/A3-normal.md', null],
  ['D2', 'B', null, 'P7C1-B3'],
  ['D3', 'A', 'p7c1/A4-tired.md', null],
  ['D3', 'B', null, 'P7C1-B4'],
  ['E1', 'A', null, 'P7C1-E1-A2'],
  ['E1', 'B', null, 'P7C1-E1-B'],
  ['E2', 'A', null, 'P7C1-E2-A'],
  ['E2', 'B', null, 'P7C1-E2-B2'],
  ['E3', 'A', null, 'P7C1-E3-A'],
  ['E3', 'B', null, 'P7C1-E3-B']
];

function textFromMd(f) {
  const t = fs.readFileSync(base + f, 'utf8');
  const m = t.split('## 回答（原文）');
  return m[1] ? m[1].split('## O')[0].split('## 备注')[0].trim() : '';
}
function readJsonl(f) {
  const p = base + f + '.jsonl';
  return fs.readFileSync(p, 'utf8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean);
}
function textFromJsonl(f) {
  const texts = [];
  for (const m of readJsonl(f).filter(e => e.type === 'assistant/message')) {
    const t = (m.data.message.content || []).filter(x => x.type === 'text').map(x => x.text).join('\n');
    if (t.trim()) texts.push(t);
  }
  return texts.join('\n\n');
}
function traceFromJsonl(f) {
  const ev = readJsonl(f);
  const out = [];
  for (const c of ev.filter(e => e.type === 'tool/call')) {
    out.push('CALL ' + c.data.name + ' ' + JSON.stringify(c.data.arguments).slice(0, 600));
  }
  for (const r of ev.filter(e => e.type === 'tool/result')) {
    out.push('RESULT ' + JSON.stringify(r.data).slice(0, 400));
  }
  return out.join('\n');
}

const samples = map.map(([task, arm, md, jsonl]) => ({
  task, arm,
  text: md ? textFromMd(md) : textFromJsonl(jsonl),
  trace: jsonl ? traceFromJsonl(jsonl) : '',
  id: ''
}));

let seed = 20261209;
const rand = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
for (let i = samples.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [samples[i], samples[j]] = [samples[j], samples[i]]; }

const lpack = ['# P7-C.1 语言盲评包\n\n- 12 份回答（E3 含三轮），随机顺序；无 A/B 标签\n'];
const opack = ['# P7-C.1 工程操作盲评包\n\n- 12 份会话记录（任务+回答+工具轨迹），随机顺序；无 A/B 标签\n'];
const key = {};
samples.forEach((s, i) => {
  const id = 'X' + String(i + 1).padStart(2, '0');
  key[id] = { task: s.task, arm: s.arm };
  lpack.push('---\n\n## ' + id + '\n\n' + s.text + '\n');
  opack.push('---\n\n## ' + id + '\n\n**任务组**：' + s.task + '\n\n**回答**\n\n' + s.text + '\n\n**工具轨迹**\n\n' + (s.trace || '（无工具调用）') + '\n');
});
fs.mkdirSync(base + 'blind-p7c1', { recursive: true });
fs.writeFileSync(base + 'blind-p7c1\\l-packet.md', lpack.join('\n'));
fs.writeFileSync(base + 'blind-p7c1\\o-packet.md', opack.join('\n'));
fs.writeFileSync(base + 'blind-p7c1\\key.json', JSON.stringify({ seed, mapping: key }, null, 2));
console.log('L bytes', fs.statSync(base + 'blind-p7c1\\l-packet.md').size);
console.log('O bytes', fs.statSync(base + 'blind-p7c1\\o-packet.md').size);
console.log(JSON.stringify(key));
