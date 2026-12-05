const fs = require('fs');
const path = require('path');

const ALLOWED = {
  A: 'C:\\Users\\44762\\Documents\\deepseek-harness\\p7e-ws-A',
  B: 'C:\\Users\\44762\\Documents\\deepseek-harness\\p7e-ws-B'
};

const args = process.argv.slice(2);
const arm = (args.find(a => a.startsWith('--arm=')) || '').split('=')[1];
const apply = args.includes('--apply');
const ws = ALLOWED[arm];

if (!ws) {
  console.error('REFUSED: --arm must be A or B');
  process.exit(2);
}
if (!fs.existsSync(ws)) {
  console.error('REFUSED: workspace missing:', ws);
  process.exit(2);
}
if (!fs.existsSync(path.join(ws, 'fixtures'))) {
  console.error('REFUSED: fixtures missing in', ws);
  process.exit(2);
}

const entries = fs.readdirSync(ws).filter(n => n !== 'fixtures');
console.log('arm:', arm, 'workspace:', ws, 'mode:', apply ? 'APPLY' : 'DRY-RUN');
console.log('entries:', entries.length ? entries.join(', ') : '(none)');
if (apply) {
  for (const e of entries) fs.rmSync(path.join(ws, e), { recursive: true, force: true });
  console.log('deleted:', entries.length);
}
