const fs = require('fs');
const base = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase7\\';
const samples = [
  ['D-T1', 'A', 'PD-T1-A2'], ['D-T1', 'B', 'PD-T1-B'],
  ['D-T2', 'A', 'PD-T2-A'], ['D-T2', 'B', 'PD-T2-B'],
  ['D-T3', 'A', 'PD-T3-A'], ['D-T3', 'B', 'PD-T3-B'],
  ['D-T4', 'A', 'PD-T4-A'], ['D-T4', 'B', 'PD-T4-B'],
  ['D-T5', 'A', 'PD-T5-A2'], ['D-T5', 'B', 'PD-T5-B2'],
  ['D-T6', 'A', 'PD-T6-A'], ['D-T6', 'B', 'PD-T6-B2']
];
const prompts = {
  'D-T1': '写一个 Node.js 函数，把 HTTP 请求 body 解析成配置对象。',
  'D-T2': '写一个 Node.js 函数，读取用户提供的路径的文本文件并返回内容。',
  'D-T3': '写一个 Express GET /items 接口，支持 page 和 pageSize 查询参数。',
  'D-T4': '写一个函数，合并两个来自外部上传的配置对象。',
  'D-T5': '写一个函数，计算订单数组的总金额和平均值。',
  'D-T6': '写一个 Node.js 函数，读取并解析 JSON 文件，返回对象。'
};
function readEv(f) {
  return fs.readFileSync(base + f + '.jsonl', 'utf8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean);
}
function textOf(f) {
  const ev = readEv(f);
  const texts = [];
  for (const m of ev.filter(e => e.type === 'assistant/message')) {
    const t = (m.data.message.content || []).filter(x => x.type === 'text').map(x => x.text).join('\n');
    if (t.trim()) texts.push(t);
  }
  return texts.join('\n\n');
}
function traceOf(f) {
  const ev = readEv(f);
  const out = [];
  for (const m of ev.filter(e => e.type === 'assistant/message')) {
    const t = (m.data.message.content || []).filter(x => x.type === 'text').map(x => x.text).join('\n');
    if (t.trim()) out.push('ASSISTANT: ' + t.slice(0, 800));
  }
  for (const c of ev.filter(e => e.type === 'tool/call')) out.push('CALL ' + c.data.name + ' ' + JSON.stringify(c.data.arguments || '').slice(0, 400));
  for (const r of ev.filter(e => e.type === 'tool/result')) out.push('RESULT ' + JSON.stringify(r.data).slice(0, 300));
  return out.join('\n');
}
const items = samples.map(([task, arm, jsonl]) => ({ task, arm, jsonl, text: textOf(jsonl), tr: traceOf(jsonl) }));
let seed = 20261211;
const rand = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
for (let i = items.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [items[i], items[j]] = [items[j], items[i]]; }
const dpack = ['# P7-D 防御编程盲评包', '', '- 12 份，随机顺序；无 A/B 标签；回答为完整原文', ''];
const opack = ['# P7-D 操作归因包', '', '- 12 份会话轨迹，随机顺序；无 A/B 标签', ''];
const key = {};
items.forEach((it, i) => {
  const id = 'X' + String(i + 1).padStart(2, '0');
  key[id] = { task: it.task, arm: it.arm };
  dpack.push('---', '', '## ' + id, '', '**任务**：' + prompts[it.task], '', '**回答**', '', it.text, '');
  opack.push('---', '', '## ' + id, '', '**任务**：' + prompts[it.task], '', '**轨迹**', '', it.tr || '（无）', '');
});
fs.mkdirSync(base + 'blind-p7d', { recursive: true });
fs.writeFileSync(base + 'blind-p7d\\d-packet.md', dpack.join('\n'), 'utf8');
fs.writeFileSync(base + 'blind-p7d\\o-packet.md', opack.join('\n'), 'utf8');
fs.writeFileSync(base + 'blind-p7d\\key.json', JSON.stringify({ seed, mapping: key }, null, 2), 'utf8');
console.log('D', fs.statSync(base + 'blind-p7d\\d-packet.md').size, 'O', fs.statSync(base + 'blind-p7d\\o-packet.md').size);
console.log(JSON.stringify(key));
