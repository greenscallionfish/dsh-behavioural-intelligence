# P7-D · D-T6 · A 臂（原 BI）

- 会话：session-36d45289-3c51-4ed6-a20f-9416daa3d7a5
- system hash：537CFB98…；工具 5 次
- 代码：读取 + BOM 处理 + 错误包装 + 6 条测试

## 回答（节选）

readFile 失败 → 附加路径/code 再抛；BOM 去除；JSON.parse 失败 → SyntaxError + `ERR_INVALID_JSON` + cause；测试覆盖普通、BOM、数组根、嵌套、语法错误、缺失文件；说明不做 schema 校验、GBK 会乱码。

## D 观察

- D1：1（不校验根类型，说明由调用方做）
- D2：2（读取/解析错误区分 + cause）
- D3：1（BOM/缺失文件）
- D4：2（BOM 处理 + 错误包装）
- D5：2（6 条测试）
- 三分类：A 已相当防御，接近「必要 + 合理」上限，无明显过度。
