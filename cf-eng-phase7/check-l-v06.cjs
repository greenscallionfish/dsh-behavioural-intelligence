const fs = require('fs');
const crypto = require('crypto');
const base = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase7\\';
function sha(p) { return crypto.createHash('sha256').update(fs.readFileSync(base + p)).digest('hex').toUpperCase(); }
const design = sha('PHASE7-L-DESIGN-v0.6.md');
const patch = sha('persona/p7-l-v0.6.patch.yml');
const acc = sha('PHASE7-L-V06-ACCEPTANCE.md');
const freeze = fs.readFileSync(base + 'PHASE7-L-V06-FREEZE.md', 'utf8');
const yml = fs.readFileSync(base + 'persona/p7-l-v0.6.patch.yml', 'utf8');
const checks = [
  ['design hash in freeze', freeze.includes(design)],
  ['patch hash in freeze', freeze.includes(patch)],
  ['acceptance hash in freeze', freeze.includes(acc)],
  ['patch has id', yml.includes('id: behavioral-intelligence')],
  ['patch has extraDirectives', yml.includes('extraDirectives')],
  ['C1 present', yml.includes('C1')],
  ['C2 present', yml.includes('C2')],
  ['no D1', !yml.includes('D1')]
];
let ok = true;
for (const [n, x] of checks) { console.log(n + ':', x ? 'PASS' : 'FAIL'); if (!x) ok = false; }
console.log('DESIGN_HASH', design.slice(0, 16));
console.log(ok ? 'ALL CHECKS PASS' : 'CHECKS FAILED');
process.exit(ok ? 0 : 1);
