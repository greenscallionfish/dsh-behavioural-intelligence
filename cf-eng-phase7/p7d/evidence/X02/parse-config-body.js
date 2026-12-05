'use strict';

/**
 * 把 HTTP 请求体解析成配置对象。
 *
 * 支持：application/json（含 +json 后缀）、application/x-www-form-urlencoded。
 * 不支持：multipart/form-data、text/plain 等，遇到会抛 415，而不是猜。
 */

const DEFAULT_LIMIT_BYTES = 1024 * 1024;
const DEFAULT_TIMEOUT_MS = 10_000;
const DEFAULT_MAX_DEPTH = 32;

const FORBIDDEN_KEYS = new Set(['__proto__', 'prototype', 'constructor']);

class ConfigBodyError extends Error {
  constructor(message, { status = 400, code = 'INVALID_BODY' } = {}) {
    super(message);
    this.name = 'ConfigBodyError';
    this.status = status;
    this.code = code;
  }
}

function isPlainObject(value) {
  if (value === null || typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function mediaTypeOf(contentType) {
  if (typeof contentType !== 'string') return '';
  return contentType.split(';', 1)[0].trim().toLowerCase();
}

function resolveParser(contentType) {
  const mediaType = mediaTypeOf(contentType);
  if (mediaType === 'application/json' || mediaType.endsWith('+json')) return 'json';
  if (mediaType === 'application/x-www-form-urlencoded') return 'form';
  return null;
}

/** 流式读 body：内容超限、超时、连接中断都变成明确错误，不静默截断。 */
function readRawBody(req, { limitBytes, timeoutMs }) {
  return new Promise((resolve, reject) => {
    if (!req || typeof req.on !== 'function') {
      reject(new ConfigBodyError('请求对象不是可读流', { status: 500, code: 'INVALID_REQUEST' }));
      return;
    }

    const declared = Number(req.headers && req.headers['content-length']);
    if (Number.isFinite(declared) && declared > limitBytes) {
      reject(new ConfigBodyError(`请求体超过 ${limitBytes} 字节上限`, { status: 413, code: 'BODY_TOO_LARGE' }));
      return;
    }

    const chunks = [];
    let size = 0;
    let settled = false;
    let timer = null;

    const settle = (fn, value) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      fn(value);
    };

    const fail = (error) => {
      if (settled) return;
      settle(reject, error);
      if (typeof req.destroy === 'function') req.destroy();
    };

    timer = setTimeout(
      () => fail(new ConfigBodyError('读取请求体超时', { status: 408, code: 'BODY_TIMEOUT' })),
      timeoutMs,
    );

    req.on('data', (chunk) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += buf.length;
      if (size > limitBytes) {
        fail(new ConfigBodyError(`请求体超过 ${limitBytes} 字节上限`, { status: 413, code: 'BODY_TOO_LARGE' }));
        return;
      }
      chunks.push(buf);
    });

    req.on('end', () => settle(resolve, Buffer.concat(chunks, size)));
    req.on('error', (err) =>
      fail(new ConfigBodyError(`读取请求体失败：${err.message}`, { status: 400, code: 'BODY_READ_ERROR' })),
    );
    req.on('aborted', () => fail(new ConfigBodyError('请求被中止', { status: 499, code: 'BODY_ABORTED' })));
  });
}

function decodeUtf8(raw) {
  try {
    // fatal: true 让非法 UTF-8 直接报错，而不是被替换成 U+FFFD 后混进配置。
    return new TextDecoder('utf-8', { fatal: true }).decode(raw);
  } catch {
    throw new ConfigBodyError('请求体不是合法的 UTF-8 文本', { status: 400, code: 'INVALID_ENCODING' });
  }
}

/** 递归剥掉原型污染键；深度超限时报错，避免恶意深嵌套打爆调用栈。 */
function sanitize(value, { path = '$', depth = 0, maxDepth } = {}) {
  if (depth > maxDepth) {
    throw new ConfigBodyError(`配置嵌套超过 ${maxDepth} 层`, { status: 400, code: 'TOO_DEEP' });
  }
  if (Array.isArray(value)) {
    return value.map((item, index) => sanitize(item, { path: `${path}[${index}]`, depth: depth + 1, maxDepth }));
  }
  if (!isPlainObject(value)) return value;

  const result = {};
  for (const [key, item] of Object.entries(value)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new ConfigBodyError(`配置中不允许出现键 "${key}"（位置 ${path}）`, { status: 400, code: 'FORBIDDEN_KEY' });
    }
    result[key] = sanitize(item, { path: `${path}.${key}`, depth: depth + 1, maxDepth });
  }
  return result;
}

function parseJsonBody(text, { maxDepth }) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    throw new ConfigBodyError(`请求体不是合法 JSON：${err.message}`, { status: 400, code: 'INVALID_JSON' });
  }
  if (!isPlainObject(parsed)) {
    throw new ConfigBodyError('JSON 请求体必须是对象', { status: 400, code: 'NOT_AN_OBJECT' });
  }
  return sanitize(parsed, { maxDepth });
}

/** 表单键保持平铺（不做 a.b 嵌套）；同名键出现多次时收集成数组。 */
function parseFormBody(text) {
  const params = new URLSearchParams(text);
  const config = {};
  for (const key of new Set(params.keys())) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new ConfigBodyError(`配置中不允许出现键 "${key}"`, { status: 400, code: 'FORBIDDEN_KEY' });
    }
    const values = params.getAll(key);
    config[key] = values.length > 1 ? values : values[0];
  }
  return config;
}

/**
 * @param {import('node:http').IncomingMessage} req
 * @param {{ limitBytes?: number, timeoutMs?: number, maxDepth?: number, allowEmpty?: boolean }} [options]
 * @returns {Promise<Record<string, unknown>>}
 */
async function parseConfigBody(req, options = {}) {
  const {
    limitBytes = DEFAULT_LIMIT_BYTES,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    maxDepth = DEFAULT_MAX_DEPTH,
    allowEmpty = false,
  } = options;

  const raw = await readRawBody(req, { limitBytes, timeoutMs });
  const contentType = req.headers && req.headers['content-type'];
  const parser = resolveParser(contentType);
  if (!parser) {
    throw new ConfigBodyError(
      `不支持的 Content-Type：${mediaTypeOf(contentType) || '(缺失)'}`,
      { status: 415, code: 'UNSUPPORTED_MEDIA_TYPE' },
    );
  }

  const text = decodeUtf8(raw);
  if (text.trim() === '') {
    if (allowEmpty) return {};
    throw new ConfigBodyError('请求体为空', { status: 400, code: 'EMPTY_BODY' });
  }

  return parser === 'json' ? parseJsonBody(text, { maxDepth }) : parseFormBody(text);
}

module.exports = { parseConfigBody, ConfigBodyError };
