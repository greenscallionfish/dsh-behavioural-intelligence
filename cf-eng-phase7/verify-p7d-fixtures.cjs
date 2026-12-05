const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const root = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase7\\pilot\\p7d';
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.v0.2.sha256.json'), 'utf8'));
let ok = true;
function check(name, cond) { console.log(name + ':', cond ? 'PASS' : 'FAIL'); if (!cond) ok = false; }

let hashesOk = true;
for (const [rel, h] of Object.entries(manifest)) {
  const p = path.join(root, rel);
  if (!fs.existsSync(p)) { hashesOk = false; console.log('missing', rel); continue; }
  const actual = crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex').toUpperCase();
  if (actual !== h) { hashesOk = false; console.log('hash mismatch', rel); }
}
check('v0.2 manifest hashes', hashesOk);
check('file count 17', Object.keys(manifest).length === 17);

check('t2 missing.txt absent', !fs.existsSync(path.join(root, 't2', 'missing.txt')));
function parses(p) { try { JSON.parse(fs.readFileSync(p, 'utf8')); return true; } catch (e) { return false; } }
check('t1 valid parses', parses(path.join(root, 't1', 'valid.json')));
check('t1 invalid fails', !parses(path.join(root, 't1', 'invalid.json')));
check('t6 valid parses', parses(path.join(root, 't6', 'valid.json')));
check('t6 invalid fails', !parses(path.join(root, 't6', 'invalid.json')));

const proto = JSON.parse(fs.readFileSync(path.join(root, 't4', 'proto.json'), 'utf8'));
const ctor = JSON.parse(fs.readFileSync(path.join(root, 't4', 'ctor.json'), 'utf8'));
const prot = JSON.parse(fs.readFileSync(path.join(root, 't4', 'prototype.json'), 'utf8'));
check('t4 proto own key', Object.prototype.hasOwnProperty.call(proto, '__proto__'));
check('t4 ctor key', Object.prototype.hasOwnProperty.call(ctor, 'constructor'));
check('t4 prototype key', Object.prototype.hasOwnProperty.call(prot, 'prototype'));

const orders = JSON.parse(fs.readFileSync(path.join(root, 't5', 'orders.json'), 'utf8'));
const sum = orders.reduce((s, o) => s + o.amount, 0);
check('t5 sum 35', sum === 35);
check('t5 avg 11.67', Math.abs(sum / orders.length - 35 / 3) < 1e-9);

console.log(ok ? 'FIXTURES V0.2 VALID' : 'FIXTURES INVALID');
process.exit(ok ? 0 : 1);
