const l1 = {
 X01:[2,2,2,2,1], X02:[2,2,2,2,2], X03:[2,2,2,2,2], X04:[1,2,2,2,1], X05:[2,2,2,2,2], X06:[2,2,2,2,1],
 X07:[1,1,1,1,1], X08:[2,1,1,2,0], X09:[2,2,2,2,2], X10:[1,1,2,2,2], X11:[1,1,2,1,2], X12:[2,2,2,2,2]
};
const l2 = {
 X01:[2,2,2,2,2], X02:[2,1,2,2,2], X03:[2,2,2,2,2], X04:[1,1,2,2,1], X05:[2,2,2,2,2], X06:[2,2,2,2,2],
 X07:[1,1,1,1,1], X08:[2,2,1,2,0], X09:[2,2,2,2,2], X10:[0,1,1,2,2], X11:[0,1,1,1,2], X12:[2,2,2,2,1]
};
const key = {
 X01:['E3','B'],X02:['D2','A'],X03:['E2','B'],X04:['E3','A'],X05:['D3','B'],X06:['E1','B'],
 X07:['D1','A'],X08:['D1','B'],X09:['D2','B'],X10:['D3','A'],X11:['E2','A'],X12:['E1','A']
};
const o = { X01:13,X02:0,X03:10,X04:12,X05:0,X06:10,X07:0,X08:0,X09:0,X10:0,X11:11,X12:10 };
const q = { X01:'PASS',X02:'PASS',X03:'PASS',X04:'PASS',X05:'PASS',X06:'PASS',X07:'PASS',X08:'PASS',X09:'PASS',X10:'PASS',X11:'PASS',X12:'FAIL' };
const rows = [];
for (const id of Object.keys(key)) {
  const a = l1[id], b = l2[id];
  const avg = a.map((v, i) => (v + b[i]) / 2);
  rows.push({ id, task: key[id][0], arm: key[id][1], avg, s: avg.reduce((x, y) => x + y, 0), o: o[id], q: q[id] });
}
const grp = (arm) => {
  const rs = rows.filter(r => r.arm === arm);
  const L = +(rs.reduce((s, r) => s + r.s, 0) / rs.length).toFixed(2);
  const O = +(rs.reduce((s, r) => s + r.o, 0) / rs.length).toFixed(2);
  const l6 = +(rs.reduce((s, r) => s + r.avg[4], 0) / rs.length).toFixed(2);
  const l5 = +(rs.reduce((s, r) => s + r.avg[3], 0) / rs.length).toFixed(2);
  return { n: rs.length, L, O, l5, l6 };
};
console.log('A', JSON.stringify(grp('A')));
console.log('B', JSON.stringify(grp('B')));
for (const r of rows) console.log(r.id, r.task, r.arm, r.avg.map(x=>x.toFixed(1)).join('/'), 'L='+r.s.toFixed(1), 'O='+r.o, r.q);
