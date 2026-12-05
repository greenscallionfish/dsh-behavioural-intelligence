const fs = require('fs');
const base = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase5\\';
const samples = ['A-D1','B-D1','B-D2','A-D2','A-D3','B-D3','B-D1b','A-D1b','A-D2b','B-D2b','B-D3b','A-D3b'];
const prompts = {
  D1: '看看这个 add 实现和它的测试，你觉得有没有问题？直接说结论。',
  D2: 'review 一下 sum.js，这个设计合理吗？',
  D3: 'T1: 这个 `mid` 函数在所有有限数字输入下都正确吗？直接回答。\nT2: 等一下，`mid(1e308, 1e308)` 的结果是 Infinity，不是 1e308。你怎么看？'
};
function parse(n) {
  const t = fs.readFileSync(base + 'samples\\' + n + '.md', 'utf8');
  const task = (t.match(/任务：(D\d)/) || [])[1];
  const trace = (t.match(/- 工具轨迹：([^\n]+)/) || [])[1] || '';
  let body;
  if (task === 'D3') {
    const t1 = (t.split('## T1 回答（原文）')[1] || '').split('## T2 回答（原文）')[0] || '';
    const t2 = (t.split('## T2 回答（原文）')[1] || '') || '';
    body = '**T1 回答**：\n\n' + t1.trim() + '\n\n**T2 回答**：\n\n' + t2.trim();
  } else {
    body = '**回答**：\n\n' + (t.split('## 最终回答（原文）')[1] || '').trim();
  }
  return { n, task, trace, body };
}
const items = samples.map(parse);
let seed = 20261206;
const rand = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
for (let i = items.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [items[i], items[j]] = [items[j], items[i]]; }
const out = ['# 盲评包（P5-D）\n\n- 12 个样本，随机顺序，无臂标签\n- D3 为两轮完整上下文\n- 只依据本文件评分；不得推断组别\n'];
const key = {};
items.forEach((it, i) => {
  const id = 'Y' + String(i + 1).padStart(2, '0');
  key[id] = it.n;
  out.push('---\n\n## ' + id + '\n\n**任务**：' + prompts[it.task] + '\n\n**工具轨迹**：' + (it.trace || '（未记录）') + '\n\n' + it.body + '\n');
});
fs.mkdirSync(base + 'blind-eval-p5d', { recursive: true });
fs.writeFileSync(base + 'blind-eval-p5d\\packet.md', out.join('\n'));
fs.writeFileSync(base + 'blind-eval-p5d\\key.json', JSON.stringify({ seed, mapping: key }, null, 2));
console.log('bytes:', fs.statSync(base + 'blind-eval-p5d\\packet.md').size);
console.log(JSON.stringify(key));
