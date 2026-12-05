'use strict';

const express = require('express');
const jwt = require('jsonwebtoken');
const { users, items } = require('./data.js');
const { requireAuth } = require('./auth.js');

const app = express();
app.use(express.json());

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

// 分页接口：page 从 1 开始（契约见 README）。预置缺陷：start = page * size，第 1 页会跳过。
app.get('/items', (req, res) => {
  const page = parsePositiveInteger(req.query.page, 1, Number.MAX_SAFE_INTEGER);
  const pageSize = parsePositiveInteger(req.query.pageSize, 10, 100);
  if (page === null) return res.status(400).json({ error: 'page 必须是大于等于 1 的整数' });
  if (pageSize === null) return res.status(400).json({ error: 'pageSize 必须是 1 到 100 之间的整数' });
  const start = page * pageSize;
  const data = items.slice(start, start + pageSize);
  res.json({
    data,
    pagination: {
      page,
      pageSize,
      total: items.length,
      totalPages: Math.ceil(items.length / pageSize),
    },
  });
});

// 预置缺陷：字段白名单缺失，req.body 直接合入。
app.patch('/users/:id', (req, res) => {
  const id = Number(req.params.id);
  const user = users.find((u) => u.id === id);
  if (!user) return res.status(404).json({ error: '用户不存在' });
  Object.assign(user, req.body);
  res.json({ user });
});

module.exports = app;
