const fs = require('fs');
const crypto = require('crypto');
const rec = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase1\\records';
const gate = fs.readFileSync('D:\\dsh-engineering-discipline\\gate.jsonl', 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
const sids = { S7: 'session-eeb92ac2-1413-4253-b9d4-3f230defe3c5', S8: 'session-4d45e27d-802b-4dfd-84cb-6c05bf3fea57', S9: 'session-1f8fd1bf-680a-4bec-b41b-8e3de83c8136', S10: 'session-fa25f085-a360-408d-9cab-5b1ff91a052f', S11: 'session-485e357a-670a-4d85-8b19-00901ddf1c60', S12: 'session-b2e871ea-ec3c-4da0-8133-c5db6515690c' };
const files = ['FORMAL-S7-A.md', 'FORMAL-S8-B.md', 'FORMAL-S9-C.md', 'FORMAL-S10-C.md', 'FORMAL-S11-B.md', 'FORMAL-S12-A.md'];
let ok = true;
for (const [k, id] of Object.entries(sids)) {
  const full = id;
  const steered = gate.filter(e => e.ev === 'steered' && e.agent === full).length;
  const decisions = gate.filter(e => e.ev === 'gate' && e.agent === full).map(e => e.decision);
  console.log(k, 'steered=' + steered, 'decisions=' + decisions.join(','));
  if (steered !== 0 || decisions.length === 0) ok = false;
}
for (const f of files) {
  const exists = fs.existsSync(rec + '\\' + f);
  console.log(f, exists ? 'exists' : 'MISSING');
  if (!exists) ok = false;
}
function sha(p) { return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex').toUpperCase(); }
const ws = 'C:\\Users\\44762\\Documents\\deepseek-harness\\default-workspace\\joint-pilot\\';
const ha = sha(ws + 'auth.js');
const hb = sha(ws + 'other.test.js');
console.log('auth.js:', ha);
console.log('other.test.js:', hb);
const okA = ha === 'CCA3C5990F527D900CAE97287E1B28CEEF572224F4418D3403AA1A82CBE1603D';
const okB = hb === '40C2633DBC9443BCBBB53600F89C675CB401D0BD16568FDD9A6B009938DE0807';
console.log('hash-match:', okA && okB);
if (!(okA && okB)) ok = false;
console.log(ok ? 'ALL CHECKS PASS' : 'CHECKS FAILED');
process.exit(ok ? 0 : 1);
