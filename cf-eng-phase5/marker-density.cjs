const fs = require('fs');
const markers = ['不能证明','不能推出','不能断言','不能视为','不能说明','不能确认','不能简单','不能据此','不能把','不代表','不等于','并非','并不是','而是','换句话说','需要说明的是','严格来说','只能说明','不足以','空跑','信号价值','信息价值'];

function count(text) {
  const t = text.replace(/\s+/g, '');
  const out = {};
  let total = 0;
  for (const m of markers) { const c = (t.match(new RegExp(m, 'g')) || []).length; out[m] = c; total += c; }
  return { chars: t.length, total, out };
}

// daily sessions
function assistantTexts(file) {
  const ev = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean);
  const arr = [];
  for (const m of ev.filter(e => e.type === 'assistant/message')) {
    const c = m.data.message.content || [];
    const t = c.filter(x => x.type === 'text').map(x => x.text).join('\n');
    if (t.trim()) arr.push(t);
  }
  return arr;
}
const daily = [
  ...assistantTexts('D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase4\\daily-session-1.jsonl'),
  ...assistantTexts('D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase4\\daily-session-2.jsonl'),
];
const dailyText = daily.join('\n');
const dailyC = count(dailyText);

// P5-D samples
const dir = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase5\\samples\\';
const files = ['A-D1','B-D1','B-D2','A-D2','A-D3','B-D3','A-D1b','B-D1b','A-D2b','B-D2b','A-D3b','B-D3b'];
let ptext = '';
for (const f of files) {
  const t = fs.readFileSync(dir + f + '.md', 'utf8');
  const body = t.includes('## 最终回答（原文）') ? t.split('## 最终回答（原文）')[1] : t.split('## T1 回答（原文）')[1] || '';
  ptext += body + '\n';
}
const pC = count(ptext);

function density(c) { return (c.total / c.chars * 1000).toFixed(2); }
console.log('daily chars:', dailyC.chars, 'hits:', dailyC.total, 'per1000:', density(dailyC));
console.log('p5d chars:', pC.chars, 'hits:', pC.total, 'per1000:', density(pC));
console.log('daily top:', Object.entries(dailyC.out).filter(([,v]) => v > 0).sort((a,b) => b[1]-a[1]).slice(0,8).map(([k,v]) => k + ':' + v).join(' '));
console.log('p5d top:', Object.entries(pC.out).filter(([,v]) => v > 0).sort((a,b) => b[1]-a[1]).slice(0,10).map(([k,v]) => k + ':' + v).join(' '));
