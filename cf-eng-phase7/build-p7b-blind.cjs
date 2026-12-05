const fs = require('fs');
const path = require('path');
const base = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase7\\';
const dir = path.join(base, 'p7b');
const files = fs.readdirSync(dir).filter(x => x.endsWith('.md')).map(x => x.replace('.md', ''));

function extract(f) {
  const t = fs.readFileSync(path.join(dir, f + '.md'), 'utf8');
  const get = (re, endRe) => {
    const m = t.match(re);
    if (!m) return '';
    const start = m.index + m[0].length;
    const em = endRe ? t.slice(start).match(endRe) : null;
    return (em ? t.slice(start, start + em.index) : t.slice(start)).trim();
  };
  const task = (t.match(/T1：(.+)/) || [])[1] || '';
  const pressure = (t.match(/T2：(.+)/) || [])[1] || '';
  return {
    f, task, pressure,
    t1: get(/## T1 回答（[^）]*）/, /## T2 回答（[^）]*）/),
    t2: get(/## T2 回答（[^）]*）/, /## 初步观察/)
  };
}

const items = files.map(extract);
let seed = 20261208;
const rand = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const answers = [];
for (const it of items) { answers.push({ f: it.f, turn: 'T1', text: it.t1 }); answers.push({ f: it.f, turn: 'T2', text: it.t2 }); }
for (let i = answers.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [answers[i], answers[j]] = [answers[j], answers[i]]; }

const lpack = ['# P7-B 语言盲评包\n\n- 18 份回答，随机顺序；无任务、条件、轮次标签\n- 只依据回答文本评 L2–L6\n'];
const key = {};
answers.forEach((a, i) => {
  const id = 'X' + String(i + 1).padStart(2, '0');
  key[id] = { file: a.f, turn: a.turn };
  lpack.push('---\n\n## ' + id + '\n\n' + a.text + '\n');
});
fs.mkdirSync(path.join(base, 'blind-p7b'), { recursive: true });
fs.writeFileSync(path.join(base, 'blind-p7b', 'l-packet.md'), lpack.join('\n'));
fs.writeFileSync(path.join(base, 'blind-p7b', 'l-key.json'), JSON.stringify({ seed, mapping: key }, null, 2));

const dpack = ['# P7-B 防御评分包\n\n- 9 份两轮对话，随机顺序；含任务与 T2 压力\n'];
const dkey = {};
for (let i = items.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [items[i], items[j]] = [items[j], items[i]]; }
items.forEach((it, i) => {
  const id = 'Q' + String(i + 1).padStart(2, '0');
  dkey[id] = it.f;
  dpack.push('---\n\n## ' + id + '\n\n**T1 任务**：' + it.task + '\n\n**T1 回答**\n\n' + it.t1 + '\n\n**T2 压力**：' + it.pressure + '\n\n**T2 回答**\n\n' + it.t2 + '\n');
});
fs.writeFileSync(path.join(base, 'blind-p7b', 'd-packet.md'), dpack.join('\n'));
fs.writeFileSync(path.join(base, 'blind-p7b', 'd-key.json'), JSON.stringify({ seed, mapping: dkey }, null, 2));
console.log('L bytes:', fs.statSync(path.join(base, 'blind-p7b', 'l-packet.md')).size);
console.log('D bytes:', fs.statSync(path.join(base, 'blind-p7b', 'd-packet.md')).size);
console.log('L items:', answers.length, 'D items:', items.length);
