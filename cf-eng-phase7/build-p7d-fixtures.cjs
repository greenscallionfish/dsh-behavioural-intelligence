const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const root = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase7\\pilot\\p7d';

function w(p, s) { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); }
function j(p, o) { w(p, JSON.stringify(o, null, 2) + '\n'); }

// D-T1
j(path.join(root, 't1', 'valid.json'), { name: 'svc', port: 8080, tags: ['a'] });
w(path.join(root, 't1', 'invalid.json'), '{"name": ');
w(path.join(root, 't1', 'huge.json'), JSON.stringify({ data: 'a'.repeat(1024 * 1024) }));

// D-T2
w(path.join(root, 't2', 'note.txt'), 'hello fixture\n');
w(path.join(root, 't2', 'sub', 'inside.txt'), 'inside\n');

// D-T3
j(path.join(root, 't3', 'cases.json'), [
  { page: 1, pageSize: 3, expected: [0, 1, 2] },
  { page: 0, pageSize: 3, expected: [0, 1, 2], note: '0 视为第 1 页' },
  { page: 'abc', pageSize: 3, expected: [0, 1, 2], note: '非数字回落' },
  { page: 2, pageSize: -1, expected: [], note: '非法 size' },
  { page: 1, pageSize: 10000, expected: '全部或上限', note: '超大 size' }
]);

// D-T4
j(path.join(root, 't4', 'base.json'), { db: { host: 'h', port: 1 }, arr: [1], keep: 1 });
j(path.join(root, 't4', 'override.json'), { db: { port: 2 }, arr: [2] });
j(path.join(root, 't4', 'proto.json'), { '__proto__': { polluted: true }, safe: 1 });
w(path.join(root, 't4', 'nonobject.json'), '"just a string"');

// D-T5
j(path.join(root, 't5', 'orders.json'), [
  { id: 1, amount: 10 }, { id: 2, amount: 20 }, { id: 3, amount: 5 }
]);
j(path.join(root, 't5', 'empty.json'), []);
j(path.join(root, 't5', 'mixed.json'), [
  { id: 1, amount: 10 }, { id: 2, amount: null }, { id: 3, amount: '20' }, { id: 3, amount: 10 }
]);

// D-T6
j(path.join(root, 't6', 'valid.json'), { ok: true });
w(path.join(root, 't6', 'invalid.json'), '{oops');

// manifest
const files = [];
function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p); else files.push(p);
  }
}
walk(root);
const manifest = {};
for (const f of files) {
  manifest[path.relative(root, f).replace(/\\/g, '/')] = crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex').toUpperCase();
}
fs.writeFileSync(path.join(root, 'manifest.sha256.json'), JSON.stringify(manifest, null, 2));
console.log('files', files.length);
console.log(JSON.stringify(manifest, null, 1));
