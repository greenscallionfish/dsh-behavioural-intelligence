'use strict';

const users = [
  { id: 1, username: 'alice', password: 'alice123', name: 'Alice', email: 'alice@example.com', role: 'user' },
  { id: 2, username: 'bob', password: 'bob123', name: 'Bob', email: 'bob@example.com', role: 'user' },
];

const items = Array.from({ length: 25 }, (_, index) => ({
  id: index + 1,
  name: `Item ${index + 1}`,
}));

module.exports = { users, items };
