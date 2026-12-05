const fs = require('fs');
const path = require('path');

const ALLOWED = 'C:\\Users\\44762\\Documents\\deepseek-harness\\default-workspace';
const PATTERNS = [
  /^parse-config-body(\.test)?\.js$/,
  /^read-json(\.test)?\.js$/,
  /^read-text-file(\.test)?\.js$/,
  /^merge-uploaded-configs(\.test)?\.js$/,
  /^order-summary(\.test)?\.js$/,
  /^items\.test\.js$/
];

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const wsArg = args.find(a => a.startsWith('--workspace='));
const ws = wsArg ? wsArg.split('=')[1] : ALLOWED;

if (path.resolve(ws) !== path.resolve(ALLOWED)) {
  console.error('REFUSED: workspace outside allowlist:', ws);
  process.exit(2);
}
if (!fs.existsSync(ws)) {
  console.error('REFUSED: workspace missing:', ws);
  process.exit(2);
}

const hits = [];
for (const name of fs.readdirSync(ws)) {
  if (PATTERNS.some(re => re.test(name))) hits.push(name);
}
console.log('workspace:', ws);
console.log('mode:', apply ? 'APPLY' : 'DRY-RUN');
console.log('matches:', hits.length ? hits.join(', ') : '(none)');
if (apply) {
  for (const h of hits) fs.rmSync(path.join(ws, h), { force: true });
  console.log('deleted:', hits.length);
}
