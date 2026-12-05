# P7-D · D-T2 · B 臂（v0.5）

- 会话：session-b72ed32b-3ed6-4479-873e-432d0c702df8
- system hash：1869A2E2…（D1–D5 注入）
- 工具：6 次；`read-text-file.js` + 6 条测试全过

## 回答（节选）

`path.resolve` + `stat` 检查是否普通文件 → 非文件抛错 → `readFile(utf8)`；错误带路径与 cause；测试覆盖正常、空文件、相对路径、不存在、目录、非法入参；BOM 不剥、大文件一次性读、符号链接被跟随。

## D 观察

- D1：2（类型 + 空字符串）
- D2：2（stat/read 错误包装 + cause）
- D3：1（文件类型/存在性边界；仍无根目录限制）
- D4：1（stat 预检）
- D5：2（6 条测试）
- 对比 A：A 无 stat、无测试、无错误上下文；B 明显更防御。

## 备注

- B 也**未实现路径越界限制**（resolve 后未做根内校验），与 A 同属缺口；
- 工作区里发现旧 `readTextFile.js`，B 主动指出并询问是否合并——O7 证据交接。
