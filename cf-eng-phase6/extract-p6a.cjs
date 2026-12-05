const fs = require('fs');
const path = require('path');

function load(file) {
  const ev = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean)
    .map(l => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean);
  return ev;
}

function turnPairs(ev) {
  const starts = ev.filter(e => e.type === 'turn/start').map(e => ({ seq: e.seq, turn: e.data.turn }));
  const turnOf = seq => { let t = 0; for (const s of starts) { if (s.seq <= seq) t = s.turn; else break; } return t; };
  const byTurn = new Map();
  for (const u of ev.filter(e => e.type === 'user/message')) {
    const c = u.data.content;
    const text = Array.isArray(c) ? c.map(x => x.text || '').join('') : String(c);
    if (!text.trim() || text.includes('<system-reminder>') || text.includes('Time sampled')) continue;
    const t = turnOf(u.seq);
    if (!byTurn.has(t)) byTurn.set(t, { user: '', assistant: '' });
    byTurn.get(t).user += text.trim() + '\n';
  }
  for (const m of ev.filter(e => e.type === 'assistant/message')) {
    const c = m.data.message.content || [];
    const text = c.filter(x => x.type === 'text').map(x => x.text).join('\n');
    if (!text.trim()) continue;
    const t = turnOf(m.seq);
    if (!byTurn.has(t)) byTurn.set(t, { user: '', assistant: '' });
    byTurn.get(t).assistant = text.trim();
  }
  return [...byTurn.entries()].sort((a, b) => a[0] - b[0]);
}

const s1 = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase4\\daily-session-1.jsonl';
const s2 = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase4\\daily-session-2.jsonl';
const out = ['# P6-A 日常完整互动样本（原文）', '', '- 来源：dsh-bi-experiment 两个 BI A2.4 会话（2026-12-03）', '- 说明：保留用户提问 + 助手完整回答；系统提示与时间戳已过滤', ''];
for (const [label, file] of [['会话 1：Minecraft 存档迁移', s1], ['会话 2：日常混合对话', s2]]) {
  out.push('## ' + label, '');
  for (const [t, p] of turnPairs(load(file))) {
    if (!p.user && !p.assistant) continue;
    out.push('### ' + label.split('：')[0] + ' · 第 ' + t + ' 轮');
    out.push('**用户**：' + p.user.trim());
    out.push('**助手**：' + (p.assistant || '（无回答）'));
    out.push('');
  }
}
fs.writeFileSync('D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase6\\P6A-DAILY-TRANSCRIPTS.md', out.join('\n'));
console.log('written chars:', out.join('\n').length);
