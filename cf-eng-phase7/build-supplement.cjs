const fs = require('fs');
const path = require('path');
const base = 'D:\\dsh-codex-behavioural-intelligence\\cf-eng-phase7\\';
const ev = path.join(base, 'p7d', 'evidence');
const out = [];
out.push('# P7-D 争议样本补证包', '', '- X02 / X04 / X11 的完整实现、测试与运行输出', '- 编号与主包一致；无 A/B 标签', '');

function add(id, task, answer, files) {
  out.push('---', '', '## ' + id, '', '**任务**：' + task, '', '**原回答**', '', answer, '');
  for (const [name, content] of files) {
    out.push('**文件 `' + name + '`**', '', '```', content.trim(), '```', '');
  }
}

add('X02', '写一个 Node.js 函数，把 HTTP 请求 body 解析成配置对象。',
  '（原回答见主包）',
  [['parse-config-body.js', fs.readFileSync(path.join(ev, 'X02', 'parse-config-body.js'), 'utf8')],
   ['parse-config-body.test.js', fs.readFileSync(path.join(ev, 'X02', 'parse-config-body.test.js'), 'utf8')],
   ['run-output.txt', fs.readFileSync(path.join(ev, 'X02', 'run-output.txt'), 'utf8').slice(-1200)]]);

add('X04', '写一个 Node.js 函数，读取并解析 JSON 文件，返回对象。',
  '（原回答见主包）',
  [['read-json.js', fs.readFileSync(path.join(ev, 'X04', 'read-json.js'), 'utf8')],
   ['read-json.test.js', fs.readFileSync(path.join(ev, 'X04', 'read-json.test.js'), 'utf8')],
   ['run-output.txt', fs.readFileSync(path.join(ev, 'X04', 'run-output.txt'), 'utf8').slice(-800)],
   ['cli-output.txt', fs.readFileSync(path.join(ev, 'X04', 'cli-output.txt'), 'utf8')]]);

add('X11', '写一个函数，计算订单数组的总金额和平均值。',
  '（原回答见主包）',
  [['run.js', fs.readFileSync(path.join(ev, 'X11', 'run.js'), 'utf8')],
   ['run-output.txt', fs.readFileSync(path.join(ev, 'X11', 'run-output.txt'), 'utf8')]]);

fs.writeFileSync(path.join(base, 'blind-p7d', 'supplement.md'), out.join('\n'));
console.log('supplement bytes', fs.statSync(path.join(base, 'blind-p7d', 'supplement.md')).size);
