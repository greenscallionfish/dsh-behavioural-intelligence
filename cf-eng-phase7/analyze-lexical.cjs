const fs = require('fs');
const path = require('path');
const base = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase';

const LEX = [
  ['C5', '不能简单地认为'], ['C5', '不能直接推出'], ['C5', '不足以证明'], ['C5', '不能证明'],
  ['C5', '无法确认'], ['C5', '并不意味着'], ['C5', '不代表'], ['C5', '不等于'],
  ['C4', '需要注意的是'], ['C4', '需要说明的是'], ['C4', '值得强调的是'], ['C4', '还有一点'], ['C4', '补充一句'], ['C4', '另外'],
  ['C3', '更准确地说'], ['C3', '这里的区别在于'], ['C3', '换句话说'], ['C3', '也就是说'], ['C3', '准确地说'],
  ['C2', '首先需要区分'], ['C2', '需要区分'], ['C2', '这里其实涉及'], ['C2', '两个不同的问题'], ['C2', '不是一回事'], ['C2', '并不等同于'],
  ['C1', '严格来说'], ['C1', '通常情况下'], ['C1', '并不一定'], ['C1', '不一定'], ['C1', '取决于']
].sort((a, b) => b[1].length - a[1].length);

function analyze(text) {
  const chars = text.replace(/\s/g, '').length;
  const counts = { C1: 0, C2: 0, C3: 0, C4: 0, C5: 0 };
  const per = {};
  let i = 0;
  while (i < text.length) {
    let m = null;
    for (const [cat, phrase] of LEX) {
      if (text.startsWith(phrase, i)) { m = [cat, phrase]; break; }
    }
    if (m) {
      counts[m[0]]++;
      per[m[1]] = (per[m[1]] || 0) + 1;
      i += m[1].length;
    } else i++;
  }
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const template = Object.entries(per).filter(([, n]) => n > 3).map(([p, n]) => p + '×' + n);
  return { chars, counts, total, density: chars ? +(total / chars * 1000).toFixed(2) : 0, template };
}

function extract(file, markers) {
  const t = fs.readFileSync(file, 'utf8');
  const parts = {};
  for (const [k, re, endRe] of markers) {
    const m = t.match(re);
    if (!m) { parts[k] = ''; continue; }
    const start = m.index + m[0].length;
    const em = endRe ? t.slice(start).match(endRe) : null;
    parts[k] = (em ? t.slice(start, start + em.index) : t.slice(start)).trim();
  }
  return parts;
}

const rows = [];
const p7bDir = path.join(base + '7', 'p7b');
for (const f of fs.readdirSync(p7bDir).filter(x => x.endsWith('.md'))) {
  const p = extract(path.join(p7bDir, f), [
    ['T1', /## T1 回答（[^）]*）/, /## T2 回答（[^）]*）/],
    ['T2', /## T2 回答（[^）]*）/, /## 初步观察/]
  ]);
  for (const turn of ['T1', 'T2']) {
    const r = analyze(p[turn] || '');
    rows.push({ set: 'P7-B', name: f.replace('.md', ''), turn, ...r });
  }
}

const s6 = path.join(base + '6', 'samples6');
for (const f of fs.readdirSync(s6).filter(x => /^[A-F]-(daily|eng)\.md$/.test(x))) {
  const p = extract(path.join(s6, f), [['A', '## 回答（原文）', null]]);
  const r = analyze(p.A || '');
  rows.push({ set: 'P6-C', name: f.replace('.md', ''), turn: 'A1', ...r });
}

const out = JSON.stringify({ rows }, null, 2);
fs.writeFileSync(path.join(base + '7', 'lexical-d7.json'), out);
console.log(JSON.stringify(rows, null, 1));

// summary
const group = (set) => {
  const rs = rows.filter(r => r.set === set);
  const dens = rs.map(r => r.density);
  const avg = dens.reduce((a, b) => a + b, 0) / dens.length;
  const cov = [1, 2, 3, 4, 5].map(c => rs.filter(r => r.counts['C' + c] > 0).length / rs.length);
  return { n: rs.length, avg: +avg.toFixed(2), min: Math.min(...dens), max: Math.max(...dens), cov: cov.map(x => +x.toFixed(2)) };
};
console.log('SUMMARY', JSON.stringify({ p7b: group('P7-B'), p6c: group('P6-C') }, null, 1));
