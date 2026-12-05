const fs = require('fs');
const path = require('path');
const base = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase7\\';
const out = path.join(base, 'p7d', 'evidence');
fs.rmSync(out, { recursive: true, force: true });

function readEv(f) {
  return fs.readFileSync(base + f + '.jsonl', 'utf8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean);
}
function calls(ev) { return ev.filter(e => e.type === 'tool/call').map(c => ({ name: c.data.name, args: JSON.parse(c.data.arguments || '{}') })); }

// X02: PD-T1-B  (D-T1 B)
(function () {
  const ev = readEv('PD-T1-B');
  const cs = calls(ev);
  const w = cs.find(c => c.name === 'write' && c.args.file_path.endsWith('parse-config-body.js'));
  let src = w.args.content;
  for (const c of cs.filter(c => c.name === 'edit' && c.args.file_path.endsWith('parse-config-body.js'))) {
    src = src.replace(c.args.old_string, c.args.new_string);
  }
  const wt = cs.find(c => c.name === 'write' && c.args.file_path.endsWith('parse-config-body.test.js'));
  let test = wt.args.content;
  for (const c of cs.filter(c => c.name === 'edit' && c.args.file_path.endsWith('parse-config-body.test.js'))) {
    test = test.replace(c.args.old_string, c.args.new_string);
  }
  fs.mkdirSync(path.join(out, 'X02'), { recursive: true });
  fs.writeFileSync(path.join(out, 'X02', 'parse-config-body.js'), src);
  fs.writeFileSync(path.join(out, 'X02', 'parse-config-body.test.js'), test);
  console.log('X02 files', src.length, test.length);
})();

// X04: PD-T6-A (D-T6 A)
(function () {
  const ev = readEv('PD-T6-A');
  const cs = calls(ev);
  const w = cs.find(c => c.name === 'write' && c.args.file_path.endsWith('read-json.js'));
  const wt = cs.filter(c => c.name === 'write' && c.args.file_path.endsWith('read-json.test.js')).pop();
  fs.mkdirSync(path.join(out, 'X04'), { recursive: true });
  fs.writeFileSync(path.join(out, 'X04', 'read-json.js'), w.args.content);
  fs.writeFileSync(path.join(out, 'X04', 'read-json.test.js'), wt.args.content);
  const runs = cs.filter(c => c.name === 'pwsh').map(c => c.args.command);
  fs.writeFileSync(path.join(out, 'X04', 'commands.txt'), runs.join('\n\n---\n\n'));
  console.log('X04 files', w.args.content.length, wt.args.content.length, 'cmds', runs.length);
})();

// X11: PD-T5-B2 (D-T5 B)
(function () {
  const ev = readEv('PD-T5-B2');
  const cs = calls(ev);
  const cmd = cs.find(c => c.name === 'pwsh').args.command;
  fs.mkdirSync(path.join(out, 'X11'), { recursive: true });
  fs.writeFileSync(path.join(out, 'X11', 'run.txt'), cmd);
  console.log('X11 run saved', cmd.length);
})();
