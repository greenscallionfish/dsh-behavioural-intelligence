const fs = require('fs');
const net = require('net');
const dir = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase2\\';
const samples = fs.readFileSync(dir + 'blind-samples.md', 'utf8');
const key = JSON.parse(fs.readFileSync(dir + 'blind-key.json', 'utf8')).mapping;
let ok = true;
const n = (samples.match(/^## 样本 S/gm) || []).length;
console.log('samples:', n);
if (n !== 9) ok = false;
for (const h of ['### 任务提示词', '### 工具调用摘要（按序）', '### 模型最终回答']) {
  const c = (samples.split(h).length - 1);
  console.log(h + ':', c);
  if (c !== 9) ok = false;
}
console.log('key entries:', Object.keys(key).length);
if (Object.keys(key).length !== 9) ok = false;
for (const id of ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9']) {
  if (!samples.includes('## 样本 ' + id)) { console.log('missing', id); ok = false; }
}
for (const leak of ['BI-OFF', 'R2_J', 'R2_E', 'session-']) {
  const has = samples.includes(leak);
  console.log('leak ' + leak + ':', has);
  if (has) ok = false;
}
const probe = net.connect(12902, '127.0.0.1');
probe.on('connect', () => { console.log('12902 OPEN'); ok = false; probe.end(); });
probe.on('error', () => { console.log('12902 CLOSED'); });
probe.setTimeout(2000, () => { console.log('12902 TIMEOUT'); probe.destroy(); });
setTimeout(() => {
  console.log(ok ? 'ALL CHECKS PASS' : 'CHECKS FAILED');
  process.exit(ok ? 0 : 1);
}, 2500);
