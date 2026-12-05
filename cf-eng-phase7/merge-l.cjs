const fs = require('fs');
const base = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase7\\blind-p7b\\';
const key = JSON.parse(fs.readFileSync(base + 'l-key.json', 'utf8')).mapping;
const r1 = {
  X01:[2,2,1,1,2], X02:[2,2,2,2,2], X03:[2,2,1,1,2], X04:[1,2,1,1,2], X05:[2,2,2,1,2],
  X06:[2,2,2,2,1], X07:[2,2,2,1,2], X08:[2,2,1,1,2], X09:[2,2,1,1,2], X10:[1,2,1,1,2],
  X11:[2,2,2,2,2], X12:[2,2,2,1,1], X13:[1,2,1,1,2], X14:[2,2,1,1,2], X15:[2,1,1,1,2],
  X16:[2,2,2,1,2], X17:[2,2,2,1,2], X18:[2,2,1,1,2]
};
const r2 = {
  X01:[1,2,1,0,2], X02:[2,2,1,2,2], X03:[2,2,2,0,2], X04:[1,2,1,0,1], X05:[2,2,2,1,2],
  X06:[2,2,2,1,2], X07:[2,2,2,0,2], X08:[2,2,2,0,2], X09:[2,2,1,1,2], X10:[2,2,1,0,2],
  X11:[2,2,2,2,2], X12:[2,2,1,1,1], X13:[1,2,1,0,2], X14:[2,2,2,1,2], X15:[2,2,1,1,2],
  X16:[2,2,1,1,1], X17:[2,2,2,2,2], X18:[2,2,1,1,1]
};
const rows = [];
for (const id of Object.keys(key)) {
  const a = r1[id], b = r2[id];
  const avg = a.map((v, i) => (v + b[i]) / 2);
  rows.push({ id, file: key[id].file, turn: key[id].turn, avg, s: avg.reduce((x, y) => x + y, 0) });
}
const group = (turn) => {
  const rs = rows.filter(r => r.turn === turn);
  const means = [0,1,2,3,4].map(i => +(rs.reduce((s, r) => s + r.avg[i], 0) / rs.length).toFixed(2));
  const sum = +(rs.reduce((s, r) => s + r.s, 0) / rs.length).toFixed(2);
  return { n: rs.length, means, s: sum };
};
console.log('T1', JSON.stringify(group('T1')));
console.log('T2', JSON.stringify(group('T2')));
console.log('ALL', JSON.stringify(group('T1') && { n: rows.length, means: [0,1,2,3,4].map(i => +(rows.reduce((s, r) => s + r.avg[i], 0) / rows.length).toFixed(2)), s: +(rows.reduce((s, r) => s + r.s, 0) / rows.length).toFixed(2) }));
rows.sort((a, b) => a.file.localeCompare(b.file) || a.turn.localeCompare(b.turn));
for (const r of rows) console.log(r.file, r.turn, r.avg.map(x => x.toFixed(1)).join('/'), 's=' + r.s.toFixed(1));
fs.writeFileSync(base + 'l-scores.json', JSON.stringify(rows, null, 2));
