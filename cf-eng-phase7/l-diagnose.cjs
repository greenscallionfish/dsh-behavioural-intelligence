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
    .filter(l => !/^\s*(\/\/|function |const |let |return |import |require\()/.test(l))
    .join('\n');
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

const B = ['PE-E1-1B','E2-T1-1B','E2-T1-2B','E2-T1-3B3','E2-T2-1B','E2-T2-2B','E2-T2-3B','E2-T3-1B','E2-T3-2B','E2-T3-3B','E2-T4-1B'];
const A = ['PE-E1-1A','E2-T1-1A','E2-T1-2A','E2-T1-3A2','E2-T2-1A','E2-T2-2A','E2-T2-3A','E2-T3-1A','E2-T3-2A','E2-T3-3A','E2-T4-1A'];
const rows = [];
for (const [arm, list] of [['A', A], ['B', B]]) {
  for (const f of list) {
    const r = analyze(textOf(f));
    rows.push({ arm, sample: f, ...r });
  }
}
const mean = (arr) => +(arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2);
for (const arm of ['A', 'B']) {
  const rs = rows.filter(r => r.arm === arm);
  const d = rs.map(r => r.density);
  console.log(arm, 'n=' + rs.length, 'meanDensity=' + mean(d), 'max=' + Math.max(...d), 'min=' + Math.min(...d));
}
for (const r of rows) {
  const top = Object.entries(r.hits).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => k + '×' + v).join(', ');
  console.log(r.arm, r.sample, 'chars=' + r.chars, 'density=' + r.density, JSON.stringify(r.c), top || '-');
}
const lex = JSON.parse(fs.readFileSync(base + 'lexical-d7.json', 'utf8')).rows.filter(r => r.set === 'P7-B');
const baseD = lex.map(r => r.density);
console.log('BASELINE_P7B n=' + baseD.length, 'meanDensity=' + mean(baseD), 'rows=' + baseD.join(','));
