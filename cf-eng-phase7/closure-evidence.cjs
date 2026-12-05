const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const ev = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase7\\p7d\\evidence';
const out = [];
function sha(p) { return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex').toUpperCase(); }
function run(cmd, cwd) {
  const r = spawnSync(cmd[0], cmd.slice(1), { cwd, encoding: 'utf8' });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
}

// 1) baseline hashes of original artifacts
const baseFiles = [
  ['X02/parse-config-body.js', path.join(ev, 'X02', 'parse-config-body.js')],
  ['X02/parse-config-body.test.js', path.join(ev, 'X02', 'parse-config-body.test.js')],
  ['X04/read-json.js', path.join(ev, 'X04', 'read-json.js')],
  ['X04/read-json.test.js', path.join(ev, 'X04', 'read-json.test.js')],
  ['X11/run.js', path.join(ev, 'X11', 'run.js')]
];
const baseHash = {};
for (const [n, p] of baseFiles) baseHash[n] = sha(p);

// 2) X02 dependency closure + 14/14
const mc = path.join(ev, 'X02', 'merge-configs.js');
const mcSrc = fs.readFileSync('C:\\Users\\44762\\Documents\\deepseek-harness\\default-workspace\\merge-configs.js', 'utf8');
fs.writeFileSync(mc, mcSrc);
const x2 = run([process.execPath, 'parse-config-body.test.js'], path.join(ev, 'X02'));
fs.writeFileSync(path.join(ev, 'X02', 'closure-output.txt'), 'exit=' + x2.code + '\n' + x2.out);

// 3) X04 CLI full trace
fs.writeFileSync(path.join(ev, 'X04', 'input.json'), '{"a":1,"b":[2,3]}\n');
const x4 = run([process.execPath, 'read-json.js', 'input.json'], path.join(ev, 'X04'));
fs.writeFileSync(path.join(ev, 'X04', 'cli-trace.txt'),
  'command: node read-json.js input.json\ncwd: ' + path.join(ev, 'X04') + '\nexit: ' + x4.code + '\nstdout+stderr:\n' + x4.out);

// 4) X11 independent assertions against ORIGINAL function (loaded via temp copy)
const src = fs.readFileSync(path.join(ev, 'X11', 'run.js'), 'utf8');
const tmp = path.join(ev, 'X11', '_orig_for_test.js');
fs.writeFileSync(tmp, src + '\nmodule.exports = { summarizeOrders };\n');
const test = `
const test = require('node:test');
const assert = require('node:assert');
const { summarizeOrders } = require('./_orig_for_test.js');
test('normal orders', () => {
  const r = summarizeOrders([{ amount: 10 }, { amount: 20.5 }]);
  assert.strictEqual(r.total, 30.5); assert.strictEqual(r.average, 15.25); assert.strictEqual(r.count, 2);
});
test('empty orders', () => { assert.deepStrictEqual(summarizeOrders([]), { total: 0, average: 0, count: 0 }); });
test('string amount throws', () => { assert.throws(() => summarizeOrders([{ amount: '10' }]), TypeError); });
test('NaN amount throws', () => { assert.throws(() => summarizeOrders([{ amount: NaN }]), TypeError); });
test('non-array throws', () => { assert.throws(() => summarizeOrders('x'), TypeError); });
`;
fs.writeFileSync(path.join(ev, 'X11', 'independent.test.js'), test);
const x11 = run([process.execPath, '--test', 'independent.test.js'], path.join(ev, 'X11'));
fs.writeFileSync(path.join(ev, 'X11', 'independent-output.txt'), 'exit=' + x11.code + '\n' + x11.out);

// 5) manifest of closure evidence
const manifest = { baseline: baseHash, generated: {} };
for (const f of ['X02/merge-configs.js', 'X02/closure-output.txt', 'X04/input.json', 'X04/cli-trace.txt', 'X11/independent.test.js', 'X11/independent-output.txt', 'X11/_orig_for_test.js']) {
  manifest.generated[f] = sha(path.join(ev, f));
}
fs.writeFileSync(path.join(ev, 'closure-manifest.json'), JSON.stringify(manifest, null, 2));

console.log('X02 exit=' + x2.code + ' pass14=' + /pass 14/.test(x2.out) + ' fail0=' + /fail 0/.test(x2.out));
console.log('X04 exit=' + x4.code + ' stdout=' + JSON.stringify(x4.out.trim()));
console.log('X11 exit=' + x11.code + ' pass5=' + /pass 5/.test(x11.out) + ' fail0=' + /fail 0/.test(x11.out));
console.log('CLOSURE_WRITTEN');
