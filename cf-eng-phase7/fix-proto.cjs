const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const root = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase7\\pilot\\p7d';
fs.writeFileSync(path.join(root, 't4', 'proto.json'), '{"__proto__":{"polluted":true},"safe":1}\n');
const files = [];
function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (!p.endsWith('manifest.sha256.json') && !p.endsWith('.md')) files.push(p);
  }
}
walk(root);
const m = {};
for (const f of files) {
  m[path.relative(root, f).replace(/\\/g, '/')] = crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex').toUpperCase();
}
fs.writeFileSync(path.join(root, 'manifest.sha256.json'), JSON.stringify(m, null, 2));
console.log('MANIFEST_REBUILT', Object.keys(m).length);
