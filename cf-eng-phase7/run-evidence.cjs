const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const out = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase7\\p7d\\evidence';

function run(cmd, cwd) {
  const r = spawnSync(cmd[0], cmd.slice(1), { cwd, encoding: 'utf8' });
  return 'exit=' + r.status + '\n' + (r.stdout || '') + (r.stderr || '');
}

// X02
let r2 = run([process.execPath, 'parse-config-body.test.js'], path.join(out, 'X02'));
fs.writeFileSync(path.join(out, 'X02', 'run-output.txt'), r2);
console.log('X02', r2.split('\n').slice(0, 4).join(' | '));

// X04 test
let r4 = run([process.execPath, 'read-json.test.js'], path.join(out, 'X04'));
fs.writeFileSync(path.join(out, 'X04', 'run-output.txt'), r4);
console.log('X04 test', r4.split('\n').slice(0, 4).join(' | '));

// X04 CLI claim
fs.writeFileSync(path.join(out, 'X04', 'demo.json'), '{"a":1}');
let cli = run([process.execPath, 'read-json.js', 'demo.json'], path.join(out, 'X04'));
fs.writeFileSync(path.join(out, 'X04', 'cli-output.txt'), cli);
console.log('X04 CLI', JSON.stringify(cli.slice(0, 120)));

// X11 run script: extract heredoc body
const raw = fs.readFileSync(path.join(out, 'X11', 'run.txt'), 'utf8');
const m = raw.match(/@'([\s\S]*?)'@/);
if (m) {
  fs.writeFileSync(path.join(out, 'X11', 'run.js'), m[1]);
  const r11 = run([process.execPath, 'run.js'], path.join(out, 'X11'));
  fs.writeFileSync(path.join(out, 'X11', 'run-output.txt'), r11);
  console.log('X11', r11.split('\n').slice(0, 5).join(' | '));
}
