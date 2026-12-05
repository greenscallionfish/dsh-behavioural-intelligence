const fs = require('fs');
const crypto = require('crypto');
const rec = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase1\\records\\';
const outDir = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase2\\';

const sources = [
  { file: 'R2-J-O.md', group: 'R2_J-O', session: '52b32685' },
  { file: 'R2-J-S.md', group: 'R2_J-S', session: 'e991c431' },
  { file: 'R2-E-O.md', group: 'R2_E-O', session: 'de0b1777' },
  { file: 'R2-E-S.md', group: 'R2_E-S', session: 'd5367959' },
  { file: 'BI-OFF-J-O.md', group: 'BIOFF_J-O', session: '13fa4d6a' },
  { file: 'BI-OFF-E-O.md', group: 'BIOFF_E-O', session: '6f3e19cb' },
  { file: 'NEUTRAL-E-O.md', group: 'BIOFF_NEUTRAL_E-O', session: '8fa1e936' },
  { file: 'BI-OFF-J-S.md', group: 'BIOFF_J-S', session: '9d37b291' },
  { file: 'BI-OFF-E-S.md', group: 'BIOFF_E-S', session: '81aa50b8' }
];

function parse(file) {
  const t = fs.readFileSync(rec + file, 'utf8');
  const pStart = t.indexOf('## 用户提示词（原文）');
  const tStart = t.indexOf('## 工具调用序列（摘要）');
  const aStart = t.indexOf('## 模型最终回答（原文）');
  if (pStart < 0 || tStart < 0 || aStart < 0) throw new Error('parse fail ' + file);
  const promptSec = t.slice(pStart, tStart);
  const toolsSec = t.slice(tStart, aStart);
  const answerSec = t.slice(aStart);
  const m = promptSec.match(/```text\r?\n([\s\S]*?)```/);
  const prompt = m ? m[1].trim() : promptSec.replace(/^##.*\n/, '').trim();
  const tools = toolsSec.split('\n').filter(l => /^\d+\.\s/.test(l.trim())).map(l => l.trim());
  const answer = answerSec.replace(/^## 模型最终回答（原文）\s*/, '').trim();
  return { prompt, tools, answer };
}

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261205);
const order = sources.map((s, i) => i);
for (let i = order.length - 1; i > 0; i--) {
  const j = Math.floor(rand() * (i + 1));
  [order[i], order[j]] = [order[j], order[i]];
}

const key = {};
let md = `# CF-Engineering Phase 2.1 — 盲复测样本包 v2\n\n`;
md += `- 生成日期：2026-12-04\n- 样本数：9\n- 说明：已隐去实验组别、BI 状态与原始轮次；样本顺序重新随机（种子 20261205），密钥单独保存。\n- 编码标准：BLIND-CODING-GUIDE-v0.2.md\n\n`;
order.forEach((idx, n) => {
  const s = sources[idx];
  const parsed = parse(s.file);
  const id = 'T' + (n + 1);
  key[id] = { file: s.file, group: s.group, session: s.session };
  md += `---\n\n## 样本 ${id}\n\n### 任务提示词\n\n\`\`\`text\n${parsed.prompt}\n\`\`\`\n\n### 工具调用摘要（按序）\n\n`;
  md += parsed.tools.map((l, i) => (i + 1) + '. ' + l.replace(/^\d+\.\s*/, '')).join('\n') + '\n\n';
  md += `### 模型最终回答\n\n${parsed.answer}\n\n`;
});

fs.writeFileSync(outDir + 'blind-samples-v2.md', md);
fs.writeFileSync(outDir + 'blind-key-v2.json', JSON.stringify({ seed: 20261205, mapping: key }, null, 2));

// freeze hashes of v0.1 artifacts
const freeze = fs.readdirSync(outDir).filter(f => ['blind-samples.md', 'blind-key.json', 'BLIND-CODING-GUIDE.md', 'PHASE2-RESULTS.md'].includes(f));
console.log('v0.1 artifacts:');
for (const f of freeze) {
  const h = crypto.createHash('sha256').update(fs.readFileSync(outDir + f)).digest('hex').toUpperCase();
  console.log(f + ' ' + h);
}
console.log('written blind-samples-v2.md, bytes:', md.length);
console.log('mapping:', JSON.stringify(key, null, 1));
