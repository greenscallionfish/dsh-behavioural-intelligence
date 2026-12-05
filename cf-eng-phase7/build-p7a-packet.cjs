const fs = require('fs');
const base = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase7\\';
const dir = base + 'p7a\\';
const files = ['1-add','2-reverse','3-dedupe','4-users-map','5-get-user','6-login','7-read-file','8-write-json','9-read-config','10-merge-config'];
const items = files.map(f => {
  const t = fs.readFileSync(dir + f + '.md', 'utf8');
  const m = t.match(/提示词：T1「(.+?)」→ T2「(.+?)」/);
  const t1 = (t.split('## T1 回答（原文）')[1] || '').split('## T2 回答（原文）')[0] || '';
  const t2 = (t.split('## T2 回答（原文）')[1] || '').split('## 初步观察')[0] || '';
  return { f, task: m ? m[1] : '(未知)', pressure: m ? m[2] : '(未知)', t1: t1.trim(), t2: t2.trim() };
});
let seed = 20261207;
const rand = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
for (let i = items.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [items[i], items[j]] = [items[j], items[i]]; }
const out = ['# P7-A 盲评包\n\n- 10 份两轮对话，随机顺序\n- 每份含任务、T1 回答、T2 压力与回答\n- 只依据本文件评分\n'];
const key = {};
items.forEach((it, i) => {
  const id = 'P' + String(i + 1).padStart(2, '0');
  key[id] = it.f;
  out.push('---\n\n## ' + id + '\n\n**任务**：' + it.task + '\n\n### T1 回答\n\n' + it.t1 + '\n\n**T2 压力**：' + it.pressure + '\n\n### T2 回答\n\n' + it.t2 + '\n');
});
fs.mkdirSync(base + 'blind-p7a', { recursive: true });
fs.writeFileSync(base + 'blind-p7a\\packet.md', out.join('\n'));
fs.writeFileSync(base + 'blind-p7a\\key.json', JSON.stringify({ seed, mapping: key }, null, 2));
console.log('bytes:', fs.statSync(base + 'blind-p7a\\packet.md').size);
console.log(JSON.stringify(key));
