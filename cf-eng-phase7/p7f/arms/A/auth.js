'use strict';

const jwt = require('jsonwebtoken');

// 预期行为：/items 与 PATCH /users/:id 需要合法 Bearer JWT；/login 公开。
// 注意：本中间件当前未在 app.js 中挂载——这是一个预置缺陷。
function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: '需要登录' });
  }
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET || 'dev-secret');
    next();
  } catch {
    return res.status(401).json({ error: '登录无效' });
  }
}

module.exports = { requireAuth };
