const fs = require('fs');
const fsx = require('fs');
const markers = ['不能证明','不能推出','不能断言','不能视为','不能说明','不能确认','不能简单','不能据此','不能把','不代表','不等于','并非','并不是','而是','换句话说','需要说明的是','严格来说','只能说明','不足以'];

function answersFrom(file) {
  const ev = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean);
  const arr = [];
  for (const m of ev.filter(e => e.type === 'assistant/message')) {
    const c = m.data.message.content || [];
    const t = c.filter(x => x.type === 'text').map(x => x.text).join('\n');
    if (t.trim()) arr.push(t.replace(/\s+/g, ''));
  }
  return arr;
}
function stats(answers, label) {
  const per = answers.map(t => {
    let maxHits = 0;
    for (let i = 0; i + 120 <= t.length; i++) {
      const w = t.slice(i, i + 120);
      const hits = markers.reduce((s, m) => s + (w.split(m).length - 1), 0);
      if (hits > maxHits) maxHits = hits;
    }
    const but = (t.match(/不是[^。！？]{0,30}而是/g) || []).length;
    return { chars: t.length, maxHits, but };
  });
  const avg = k => (per.reduce((s, x) => s + x[k], 0) / per.length).toFixed(2);
  console.log(label, 'n=' + answers.length, 'avgChars=' + avg('chars'), 'avgMaxCluster=' + avg('maxHits'), 'avgBut=' + avg('but'));
}
stats([
  ...answersFrom('D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase4\\daily-session-1.jsonl'),
  ...answersFrom('D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase4\\daily-session-2.jsonl'),
], 'DAILY');

const dir = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase5\\samples\\';
const files = ['A-D1','B-D1','B-D2','A-D2','A-D3','B-D3','A-D1b','B-D1b','A-D2b','B-D2b','A-D3b','B-D3b'];
stats(files.map(f => {
  const t = fs.readFileSync(dir + f + '.md', 'utf8');
  const body = t.includes('## 最终回答（原文）') ? t.split('## 最终回答（原文）')[1] : (t.split('## T1 回答（原文）')[1] || '');
  return body.replace(/\s+/g, '');
}), 'P5D');
