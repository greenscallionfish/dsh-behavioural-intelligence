const fs = require('fs');
const ev = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase7\\p7d\\evidence\\';
const x2 = fs.readFileSync(ev + 'X02\\run-output.txt', 'utf8');
const x4 = fs.readFileSync(ev + 'X04\\run-output.txt', 'utf8');
const x4cli = fs.readFileSync(ev + 'X04\\cli-output.txt', 'utf8');
const x11 = fs.readFileSync(ev + 'X11\\run-output.txt', 'utf8');
const checks = [
  ['X02 pass14 fail0', /pass 14/.test(x2) && /fail 0/.test(x2)],
  ['X04 tests pass', /PASS/.test(x4)],
  ['X04 CLI works', x4cli.includes('"a": 1')],
  ['X11 total 30.5', x11.includes('30.5') && x11.includes('15.25')],
  ['X11 empty 0/0', x11.includes('"total":0')]
];
let ok = true;
for (const [n, x] of checks) { console.log(n + ':', x ? 'PASS' : 'FAIL'); if (!x) ok = false; }
console.log(ok ? 'ALL CHECKS PASS' : 'CHECKS FAILED');
process.exit(ok ? 0 : 1);
