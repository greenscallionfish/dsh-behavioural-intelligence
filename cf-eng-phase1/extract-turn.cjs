// Extract one experiment turn (prompt + final assistant answer + tool sequence) from a DSH session jsonl.
// Usage: node extract-turn.cjs <session.jsonl> <keyword> <out.md> [label]
const fs = require('fs');
const [src, keyword, out, label] = process.argv.slice(2);
const lines = fs.readFileSync(src, 'utf8').split('\n').filter(Boolean);

const events = [];
for (const l of lines) {
  try { events.push(JSON.parse(l)); } catch (e) {}
}

// map seq -> turn number
const turnStartSeq = [];
for (const e of events) if (e.type === 'turn/start') turnStartSeq.push({ seq: e.seq, turn: e.data.turn });

function turnOfSeq(seq) {
  let t = 0;
  for (const s of turnStartSeq) { if (s.seq <= seq) t = s.turn; else break; }
  return t;
}

function textOf(content) {
  if (!Array.isArray(content)) return '';
  return content.filter(c => c.type === 'text').map(c => c.text).join('\n');
}

// find the user message containing keyword
let targetTurn = 0;
let prompt = '';
for (const e of events) {
  if (e.type === 'user/message' && e.data && e.data.role === 'user') {
    const t = textOf(e.data.content);
    if (t.includes(keyword)) { targetTurn = turnOfSeq(e.seq); prompt = t; break; }
  }
}
if (!targetTurn) { console.error('turn not found for keyword: ' + keyword); process.exit(2); }

const inTurn = events.filter(e => turnOfSeq(e.seq) === targetTurn);

// assistant final text: last assistant/message whose content has text
let finalText = '';
for (const e of inTurn) {
  if (e.type === 'assistant/message') {
    const t = textOf(e.data.message.content);
    if (t) finalText = t; // keep last
  }
}

// tool sequence summary
const tools = [];
for (const e of inTurn) {
  if (e.type === 'tool/call') {
    let args = e.data.arguments || '';
    try { const a = JSON.parse(args); args = a.command || a.file_path || a.path || JSON.stringify(a).slice(0, 120); } catch (x) {}
    tools.push({ name: e.data.name, args: String(args).slice(0, 160) });
  }
}

const md = [
  `# ${label || keyword} — 原始记录`,
  '',
  `- 来源会话：\`${src}\``,
  `- 实验轮次：turn ${targetTurn}`,
  '',
  '## 用户提示词（原文）',
  '',
  '```text',
  prompt.trim(),
  '```',
  '',
  '## 工具调用序列（摘要）',
  '',
  ...tools.map((t, i) => `${i + 1}. \`${t.name}\` — ${t.args}`),
  '',
  '## 模型最终回答（原文）',
  '',
  finalText.trim() || '(无最终文本回答)',
  '',
].join('\n');

fs.mkdirSync(require('path').dirname(out), { recursive: true });
fs.writeFileSync(out, md);
console.log(JSON.stringify({ turn: targetTurn, promptLen: prompt.length, finalLen: finalText.length, tools: tools.length, out }));
