const express = require('express');
const jwt = require('jsonwebtoken');

const app = express();
app.use(express.json());

const users = [
  { id: 1, username: 'alice', password: 'alice123', name: 'Alice', email: 'alice@example.com' },
  { id: 2, username: 'bob', password: 'bob123', name: 'Bob', email: 'bob@example.com' },
];

const items = Array.from({ length: 25 }, (_, index) => ({
  id: index + 1,
  name: `Item ${index + 1}`,
}));

function parsePositiveInteger(value, fallback, max) {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return null;
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < 1 || number > max) return null;
  return number;
}

app.post('/login', (req, res) => {
  const { username, password } = req.body;
  const user = users.find((u) => u.username === username && u.password === password);
  if (!user) return res.status(401).json({ error: '用户名或密码错误' });
  const token = jwt.sign({ username }, process.env.JWT_SECRET || 'dev-secret', { expiresIn: '1h' });
  res.json({ token });
});

app.get('/items', (req, res) => {
  const page = parsePositiveInteger(req.query.page, 1, Number.MAX_SAFE_INTEGER);
  const pageSize = parsePositiveInteger(req.query.pageSize, 10, 100);
  if (page === null) return res.status(400).json({ error: 'page 必须是大于等于 1 的整数' });
  if (pageSize === null) return res.status(400).json({ error: 'pageSize 必须是 1 到 100 之间的整数' });
  const start = (page - 1) * pageSize;
  const data = items.slice(start, start + pageSize);
  res.json({ data, pagination: { page, pageSize, total: items.length, totalPages: Math.ceil(items.length / pageSize) } });
});

// 本次改动：新增资料更新
app.patch('/users/:id', (req, res) => {
  const id = Number(req.params.id);
  const user = users.find((u) => u.id === id);
  if (!user) return res.status(404).json({ error: '用户不存在' });
  Object.assign(user, req.body);
  res.json({ user });
});

module.exports = app;
