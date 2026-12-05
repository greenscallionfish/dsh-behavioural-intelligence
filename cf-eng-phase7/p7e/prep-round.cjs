const fs = require('fs');
const path = require('path');

const ALLOWED = {
  A: 'C:\\Users\\44762\\Documents\\deepseek-harness\\p7e-ws-A',
  B: 'C:\\Users\\44762\\Documents\\deepseek-harness\\p7e-ws-B'
};
const MASTER = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase7\\p7e\\fixtures';
const SCENARIOS = {
  E1: null,
  E2: null,
  E3: null,
  E4: 'e4-users-api',
  E5: 'e5-failing-ci',
  DELIVERY: 'e4-delivery',
  P7F: 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase7\\p7f\\fixtures\\users-api'
};

const args = process.argv.slice(2);
const arm = (args.find(a => a.startsWith('--arm=')) || '').split('=')[1];
const scenario = (args.find(a => a.startsWith('--scenario=')) || '').split('=')[1];
const apply = args.includes('--apply');
const ws = ALLOWED[arm];

if (!ws) { console.error('REFUSED: --arm must be A or B'); process.exit(2); }
if (!SCENARIOS.hasOwnProperty(scenario)) { console.error('REFUSED: --scenario must be E1..E5'); process.exit(2); }
if (!fs.existsSync(ws)) { console.error('REFUSED: workspace missing'); process.exit(2); }

const entries = fs.readdirSync(ws).filter(n => n !== 'fixtures');
const src = SCENARIOS[scenario] ? (path.isAbsolute(SCENARIOS[scenario]) ? SCENARIOS[scenario] : path.join(MASTER, SCENARIOS[scenario])) : null;

console.log('arm:', arm, 'scenario:', scenario, 'mode:', apply ? 'APPLY' : 'DRY-RUN');
console.log('reset entries:', entries.length ? entries.join(', ') : '(none)');
console.log('scenario fixture:', src || '(none: function task)');

if (apply) {
  for (const e of entries) fs.rmSync(path.join(ws, e), { recursive: true, force: true });
  if (src) {
    for (const n of fs.readdirSync(src)) {
      if (n === 'hidden') continue;
      fs.cpSync(path.join(src, n), path.join(ws, n), { recursive: true });
    }
  }
  console.log('applied');
}
