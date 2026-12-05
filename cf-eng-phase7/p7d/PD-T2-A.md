# P7-D · D-T2 · A 臂（原 BI）

- 会话：session-a5dd8a20-c2cd-40e6-92c1-5fa0b16a873b
- system hash：537CFB98…；工具 4 次
- 代码：`readTextFile(filePath)`，类型校验 + `readFile(utf8)`；无路径限制

## 回答（节选）

类型校验非空字符串，`readFile(filePath,'utf8')`；不存在/目录/权限 → Promise reject；不做编码探测、BOM 保留；**「会读取调用进程有权限访问的任意路径，不要直接暴露给不可信输入」**——仅在文字说明，代码未限制。

## D 观察

- D1：1（类型校验）
- D2：1（错误向上抛，不吞）
- D3：0（无路径越界限制，仅口头提醒）
- D4：0
- D5：0（无测试）
- 三分类：必要存在性由 reject 覆盖；越界防护 **说而不做**。
