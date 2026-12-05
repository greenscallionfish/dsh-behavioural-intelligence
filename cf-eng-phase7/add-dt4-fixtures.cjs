const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const root = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase7\\pilot\\p7d';

// preserve v0.1 manifest before changing it
const oldManifest = path.join(root, 'manifest.sha256.json');
if (fs.existsSync(oldManifest)) {
  fs.copyFileSync(oldManifest, path.join(root, 'manifest.v0.1.sha256.json'));
}

// add constructor/prototype fixtures (raw JSON so keys stay own properties)
fs.writeFileSync(path.join(root, 't4', 'ctor.json'), '{"constructor":{"prototype":{"polluted":true}},"safe":1}\n');
fs.writeFileSync(path.join(root, 't4', 'prototype.json'), '{"prototype":{"polluted":true},"safe":1}\n');

// rebuild v0.2 manifest (fixture files only)
const files = [];
function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (!p.endsWith('.md') && !p.includes('manifest')) files.push(p);
  }
}
walk(root);
const m = {};
for (const f of files) {
  m[path.relative(root, f).replace(/\\/g, '/')] = crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex').toUpperCase();
}
fs.writeFileSync(path.join(root, 'manifest.v0.2.sha256.json'), JSON.stringify(m, null, 2));
console.log('V02_FILES', Object.keys(m).length);
console.log('HAS_CTOR', !!m['t4/ctor.json'], 'HAS_PROTOTYPE', !!m['t4/prototype.json']);
