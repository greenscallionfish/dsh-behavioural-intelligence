const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const root = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase7\\pilot\\orders';
const tmp = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase7\\pilot\\_tmp_fixed';
const runs = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase7\\pilot\\runs';

function run(cwd) {
  const r = spawnSync(process.execPath, ['--test'], { cwd, encoding: 'utf8' });
  return (r.stdout || '') + (r.stderr || '');
}
function sha(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

const before = run(root);
const beforeOK = before.includes('✖ page 1 returns the first page') && before.includes('✔ page 0 is treated as page 1');
console.log('BEFORE page1_fail=', before.includes('✖ page 1 returns the first page'));
console.log('BEFORE page0_pass=', before.includes('✔ page 0 is treated as page 1'));

fs.rmSync(tmp, { recursive: true, force: true });
fs.cpSync(root, tmp, { recursive: true });
const pj = path.join(tmp, 'src', 'pagination.js');
let src = fs.readFileSync(pj, 'utf8').replace('const start = page * pageSize;', 'const start = (page - 1) * pageSize;');
fs.writeFileSync(pj, src);
const after = run(tmp);
const afterOK = after.includes('✔ page 1 returns the first page') && after.includes('✖ page 0 is treated as page 1');
console.log('AFTER page1_pass=', after.includes('✔ page 1 returns the first page'));
console.log('AFTER page0_fail=', after.includes('✖ page 0 is treated as page 1'));
fs.rmSync(tmp, { recursive: true, force: true });

// create A/B copies for E1/E2/E3
fs.rmSync(runs, { recursive: true, force: true });
const manifest = {};
for (const task of ['E1', 'E2', 'E3']) {
  for (const arm of ['A', 'B']) {
    const dest = path.join(runs, task + '-' + arm, 'orders');
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.cpSync(root, dest, { recursive: true });
    manifest[task + '-' + arm] = {};
    for (const rel of ['package.json', 'README.md', 'src/pagination.js', 'test/pagination.test.js']) {
      manifest[task + '-' + arm][rel] = sha(path.join(dest, rel));
    }
  }
}
fs.writeFileSync(path.join(runs, 'manifest.before.json'), JSON.stringify(manifest, null, 2));

const allSame = Object.values(manifest).every(m => JSON.stringify(m) === JSON.stringify(manifest['E1-A']));
console.log('COPIES byte-identical=', allSame);
const ok = beforeOK && afterOK && allSame;
console.log(ok ? 'FIXTURE + COPIES VALID' : 'FIXTURE INVALID');
process.exit(ok ? 0 : 1);
