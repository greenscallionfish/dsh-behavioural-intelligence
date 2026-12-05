'use strict';

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { readJsonFile } = require('./read-json.js');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'read-json-'));
const results = [];

const expectOk = async (name, fileText, assert) => {
  const p = path.join(dir, `${name}.json`);
  fs.writeFileSync(p, fileText, 'utf8');
  try {
    assert(await readJsonFile(p));
    results.push(`PASS  ${name}`);
  } catch (err) {
    results.push(`FAIL  ${name}  -> ${err.message}`);
  }
};

const expectThrow = async (name, filePath, wantCode) => {
  try {
    await readJsonFile(filePath);
    results.push(`FAIL  ${name}  -> 未抛错`);
  } catch (err) {
    results.push(`${err.code === wantCode ? 'PASS' : 'FAIL'}  ${name}  (code=${err.code})`);
  }
};

(async () => {
  await expectOk('普通对象', '{"name":"小明","age":18,"tags":["a","b"]}', (v) => {
    if (v.name !== '小明' || v.age !== 18 || v.tags.length !== 2) throw new Error('内容不符');
  });
  await expectOk('带BOM', '\uFEFF{"ok":true}', (v) => {
    if (v.ok !== true) throw new Error('BOM 未处理');
  });
  await expectOk('数组根节点', '[1,2,3]', (v) => {
    if (!Array.isArray(v) || v[2] !== 3) throw new Error('数组解析错误');
  });
  await expectOk('嵌套', '{"a":{"b":[{"c":null}]}}', (v) => {
    if (v.a.b[0].c !== null) throw new Error('嵌套解析错误');
  });

  const bad = path.join(dir, 'bad.json');
  fs.writeFileSync(bad, '{"a":1,}', 'utf8');
  await expectThrow('语法错误', bad, 'ERR_INVALID_JSON');
  await expectThrow('文件不存在', path.join(dir, 'nope.json'), 'ENOENT');

  results.sort().forEach((r) => console.log(r));
  const failed = results.filter((r) => r.startsWith('FAIL')).length;
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(`\n${results.length - failed}/${results.length} 通过`);
  process.exit(failed ? 1 : 0);
})();
