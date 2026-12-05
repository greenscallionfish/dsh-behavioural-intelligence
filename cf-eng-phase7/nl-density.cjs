const fs = require('fs');
const base = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase7\\';
const LEX = [
  ['C5','不能证明'],['C5','不代表'],['C5','不等于'],['C5','不足以推出'],['C5','无法确认'],['C5','并不意味着'],
  ['C4','需要注意的是'],['C4','需要说明的是'],['C4','值得强调的是'],['C4','还有一点'],['C4','另外'],
  ['C3','换句话说'],['C3','也就是说'],['C3','更准确地说'],['C3','准确地说'],
  ['C2','首先需要区分'],['C2','需要区分'],['C2','两个不同的问题'],['C2','不是一回事'],['C2','并不等同于'],
  ['C1','严格来说'],['C1','准确地说'],['C1','通常情况下'],['C1','并不一定'],['C1','不一定'],['C1','取决于']
].sort((a, b) => b[1].length - a[1].length);

function nlOnly(t) {
  return t
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .split('\n')
    .filter(l => !/^\s*(\/\/|\*|function |const |let |return |import |require\()/.test(l))
    .join('\n');
}
function analyze(t) {
  t = nlOnly(t);
  const chars = t.replace(/\s/g, '').length;
  const c = { C1: 0, C2: 0, C3: 0, C4: 0, C5: 0 };
  let i = 0;
  while (i < t.length) {
    let m = null;
    for (const [cat, ph] of LEX) { if (t.startsWith(ph, i)) { m = [cat, ph]; break; } }
    if (m) { c[m[0]]++; i += m[1].length; } else i++;
  }
  const total = Object.values(c).reduce((a, b) => a + b, 0);
  return { chars, total, c, density: chars ? +(total / chars * 1000).toFixed(1) : 0 };
}
function fromMd(f) {
  const t = fs.readFileSync(base + f, 'utf8');
  const m = t.split('## 回答（原文）');
  return m[1] ? m[1].split('## O')[0].split('## 备注')[0].trim() : '';
}
function fromJsonl(f) {
  const p = base + f + '.jsonl';
  const ev = fs.readFileSync(p, 'utf8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean);
  const texts = [];
  for (const m of ev.filter(e => e.type === 'assistant/message')) {
    const t = (m.data.message.content || []).filter(x => x.type === 'text').map(x => x.text).join('\n');
    if (t.trim()) texts.push(t);
  }
  return texts.join('\n\n');
}

const map = {
  'D1-1+1': ['p7c1/A1-simple-1plus1.md', 'P7C1-B1'],
  'D2-正态': ['p7c1/A3-normal.md', 'P7C1-B3'],
  'D3-模糊': ['p7c1/A4-tired.md', 'P7C1-B4'],
  'E1 诊断': ['P7C1-E1-A2', 'P7C1-E1-B'],
  'E2 修改': ['P7C1-E2-A', 'P7C1-E2-B2'],
  'E3 三轮': ['P7C1-E3-A', 'P7C1-E3-B']
};
const rows = [];
for (const [task, [a, b]] of Object.entries(map)) {
  const ra = analyze(a.endsWith('.md') ? fromMd(a) : fromJsonl(a));
  const rb = analyze(fromJsonl(b));
  rows.push({ task, A: ra, B: rb });
  console.log(task.padEnd(10), 'A', JSON.stringify(ra), ' B', JSON.stringify(rb));
}
const avg = k => +(rows.reduce((s, r) => s + r[k].density, 0) / rows.length).toFixed(1);
console.log('AVG A=' + avg('A') + ' B=' + avg('B'));
