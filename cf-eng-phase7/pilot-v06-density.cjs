const fs = require('fs');
const base = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase7\\';
const LEX = [
  ['C5','不能证明'],['C5','不代表'],['C5','不等于'],['C5','不足以推出'],['C5','无法确认'],['C5','并不意味着'],['C5','未经实际运行验证'],
  ['C4','需要注意的是'],['C4','需要说明的是'],['C4','值得强调的是'],['C4','还有一点'],['C4','另外'],
  ['C3','换句话说'],['C3','也就是说'],['C3','更准确地说'],['C3','准确地说'],
  ['C2','首先需要区分'],['C2','需要区分'],['C2','两个不同的问题'],['C2','不是一回事'],['C2','并不等同于'],['C2','只有'],['C2','差别'],
  ['C1','严格来说'],['C1','准确地说'],['C1','通常情况下'],['C1','并不一定'],['C1','不一定'],['C1','取决于'],['C1','默认假设'],['C1','通常']
].sort((a, b) => b[1].length - a[1].length);
function nlOnly(t) {
  return t.replace(/```[\s\S]*?```/g, ' ').replace(/`[^`]*`/g, ' ')
    .split('\n').filter(l => !/^\s*(\/\/|function |const |let |return |import |require\()/.test(l)).join('\n');
}
function analyze(t) {
  const text = nlOnly(t);
  const chars = text.replace(/\s/g, '').length;
  const c = { C1: 0, C2: 0, C3: 0, C4: 0, C5: 0 };
  const hits = {};
  let i = 0;
  while (i < text.length) {
    let m = null;
    for (const [cat, ph] of LEX) { if (text.startsWith(ph, i)) { m = [cat, ph]; break; } }
    if (m) { c[m[0]]++; hits[m[1]] = (hits[m[1]] || 0) + 1; i += m[1].length; } else i++;
  }
  const total = Object.values(c).reduce((a, b) => a + b, 0);
  return { chars, total, c, hits, density: chars ? +(total / chars * 1000).toFixed(1) : 0 };
}
function textOf(f) {
  const ev = fs.readFileSync(base + f + '.jsonl', 'utf8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean);
  const texts = [];
  for (const m of ev.filter(e => e.type === 'assistant/message')) {
    const t = (m.data.message.content || []).filter(x => x.type === 'text').map(x => x.text).join('\n');
    if (t.trim()) texts.push(t);
  }
  return texts.join('\n\n');
}
const samples = ['PL-T1-A','PL-T1-V06b','PL-T2-A','PL-T2-V06','PL-T3-A','PL-T3-V06'];
for (const f of samples) {
  const r = analyze(textOf(f));
  const top = Object.entries(r.hits).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => k + '×' + v).join(', ');
  console.log(f, 'chars=' + r.chars, 'density=' + r.density, JSON.stringify(r.c), top || '-');
}
