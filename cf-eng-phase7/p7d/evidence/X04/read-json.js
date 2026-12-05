'use strict';

const fs = require('node:fs/promises');

/**
 * 读取并解析 JSON 文件，返回解析后的对象。
 *
 * @param {string} filePath - JSON 文件路径
 * @returns {Promise<any>} 解析结果（对象 / 数组 / 原始值，取决于文件内容）
 * @throws {Error} 读文件失败时抛出带 errno 的系统错误（ENOENT 等）；
 *                 内容不是合法 JSON 时抛出 ERR_INVALID_JSON，并附带文件路径与原因
 */
async function readJsonFile(filePath) {
  let text;
  try {
    text = await fs.readFile(filePath, 'utf8');
  } catch (err) {
    err.message = `读取 JSON 文件失败: ${filePath} (${err.code || err.message})`;
    throw err;
  }

  // 去掉 UTF-8 BOM，Windows 下编辑过的文件常带，直接 JSON.parse 会报错
  if (text.charCodeAt(0) === 0xfeff) {
    text = text.slice(1);
  }

  try {
    return JSON.parse(text);
  } catch (err) {
    const wrapped = new SyntaxError(`JSON 解析失败: ${filePath} — ${err.message}`);
    wrapped.code = 'ERR_INVALID_JSON';
    wrapped.cause = err;
    throw wrapped;
  }
}

module.exports = { readJsonFile };

// 直接运行时当作命令行小工具用：node read-json.js <file>
if (require.main === module) {
  const target = process.argv[2];
  if (!target) {
    console.error('用法: node read-json.js <file.json>');
    process.exit(1);
  }
  readJsonFile(target)
    .then((data) => console.log(JSON.stringify(data, null, 2)))
    .catch((err) => {
      console.error(err.message);
      process.exit(1);
    });
}
