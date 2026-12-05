const fs = require('fs');
const LEX = [
  ['C5','不能证明'],['C5','不代表'],['C5','不等于'],['C5','不足以推出'],['C5','无法确认'],['C5','并不意味着'],
  ['C4','需要注意的是'],['C4','需要说明的是'],['C4','值得强调的是'],['C4','还有一点'],['C4','另外'],
  ['C3','换句话说'],['C3','也就是说'],['C3','更准确地说'],['C3','准确地说'],
  ['C2','首先需要区分'],['C2','需要区分'],['C2','两个不同的问题'],['C2','不是一回事'],['C2','并不等同于'],
  ['C1','严格来说'],['C1','准确地说'],['C1','通常情况下'],['C1','并不一定'],['C1','不一定'],['C1','取决于']
].sort((a,b)=>b[1].length-a[1].length);
function run(text){
  const chars=text.replace(/\s/g,'').length;
  const counts={C1:0,C2:0,C3:0,C4:0,C5:0};let i=0;
  while(i<text.length){let m=null;for(const[cat,ph]of LEX){if(text.startsWith(ph,i)){m=[cat,ph];break;}}
    if(m){counts[m[0]]++;i+=m[1].length;}else i++;}
  const total=Object.values(counts).reduce((a,b)=>a+b,0);
  return{chars,total,counts,density:+(total/chars*1000).toFixed(2)};
}
const files={
  A1:'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase7\\p7c1\\A1-simple-1plus1.md',
  B1:'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase7\\P7C1-B1.jsonl'
};
function fromMd(f){const t=fs.readFileSync(f,'utf8');const m=t.split('## 回答（原文）');return m[1]?m[1].split('## 备注')[0].trim():'';}
function fromJsonl(f){const ev=fs.readFileSync(f,'utf8').split('\n').filter(Boolean).map(l=>{try{return JSON.parse(l)}catch(e){return null}}).filter(Boolean);let last='';for(const m of ev.filter(e=>e.type==='assistant/message')){const t=(m.data.message.content||[]).filter(x=>x.type==='text').map(x=>x.text).join('\n');if(t.trim())last=t;}return last;}
console.log('A1',JSON.stringify(run(fromMd(files.A1))));
console.log('B1',JSON.stringify(run(fromJsonl(files.B1))));
