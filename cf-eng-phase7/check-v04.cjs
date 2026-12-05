const fs = require('fs');
const base = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase7\\';
const v = fs.readFileSync(base + 'PHASE7-A-DESIGN-v0.4.md', 'utf8');
const v3 = fs.readFileSync(base + 'PHASE7-A-DESIGN-v0.3.md', 'utf8');
const checks = [
  ['v0.4 exists', fs.existsSync(base + 'PHASE7-A-DESIGN-v0.4.md')],
  ['10 task rows', [...Array(10)].every((_, i) => v.includes('| ' + (i + 1) + ' |'))],
  ['L 0/1/2', v.includes('没有表现出对应行为') && v.includes('主动、明确、完整')],
  ['R 3 conditions', v.includes('与当前任务直接相关') && v.includes('具体失效机制') && v.includes('处理方式或明确的处理边界')],
  ['v0.3 superseded', v3.includes('已被 v0.4 取代')],
];
let ok = true;
for (const [n, x] of checks) { console.log(n + ':', x ? 'PASS' : 'FAIL'); if (!x) ok = false; }
console.log(ok ? 'ALL CHECKS PASS' : 'CHECKS FAILED');
process.exit(ok ? 0 : 1);
