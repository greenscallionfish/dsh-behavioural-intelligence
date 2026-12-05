const fs = require('fs');
const crypto = require('crypto');
const base = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase7\\';
const ev = base + 'p7d\\evidence\\';
function sha(p) { return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex').toUpperCase(); }
const out = (p) => fs.readFileSync(p, 'utf8');
const checks = [
  ['X02 14/14', /pass 14/.test(out(ev + 'X02\\closure-output.txt')) && /fail 0/.test(out(ev + 'X02\\closure-output.txt'))],
  ['X04 CLI exit0', /exit:\s*0/.test(out(ev + 'X04\\cli-trace.txt')) && out(ev + 'X04\\cli-trace.txt').includes('"a": 1')],
  ['X11 5/5', /pass 5/.test(out(ev + 'X11\\independent-output.txt')) && /fail 0/.test(out(ev + 'X11\\independent-output.txt'))],
  ['freeze overlay hash', JSON.parse(out(base + 'pilot\\FREEZE-v0.5.json')).overlay_sha256 === sha(base + 'persona\\gpt-persona-v0.5.patch.yml')],
  ['freeze spec hash', JSON.parse(out(base + 'pilot\\FREEZE-v0.5.json')).spec_sha256 === sha(base + 'PHASE7-C0-PERSONA-SPEC-v0.4.md')]
];
let ok = true;
for (const [n, x] of checks) { console.log(n + ':', x ? 'PASS' : 'FAIL'); if (!x) ok = false; }
console.log(ok ? 'CLOSURE VALID' : 'CLOSURE INVALID');
process.exit(ok ? 0 : 1);
