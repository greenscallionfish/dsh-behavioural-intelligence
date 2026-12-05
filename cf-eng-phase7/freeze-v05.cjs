const fs = require('fs');
const crypto = require('crypto');
const base = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase7\\';
function sha(p) { return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex').toUpperCase(); }
const obj = {
  role: 'D/O-behavior-baseline',
  spec: 'PHASE7-C0-PERSONA-SPEC-v0.4.md',
  spec_sha256: sha(base + 'PHASE7-C0-PERSONA-SPEC-v0.4.md'),
  overlay: 'persona/gpt-persona-v0.5.patch.yml',
  overlay_sha256: sha(base + 'persona/gpt-persona-v0.5.patch.yml'),
  status: 'frozen',
  date: '2026-12-05',
  evidence: ['p7d/evidence/closure-manifest.json', 'PHASE7-D-CLOSURE.md'],
  note: 'X11 original D5=1; added assertions are evidence only, not retroactive'
};
fs.writeFileSync(base + 'pilot/FREEZE-v0.5.json', JSON.stringify(obj, null, 2));
console.log(JSON.stringify(obj));
