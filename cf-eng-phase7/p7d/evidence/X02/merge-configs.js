function isPlainObject(value) {
  if (value === null || typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function mergeConfigs(base, override) {
  const result = { ...base };
  delete result.__proto__;

  for (const [key, value] of Object.entries(override)) {
    if (key === '__proto__') continue;

    result[key] =
      isPlainObject(result[key]) && isPlainObject(value)
        ? mergeConfigs(result[key], value)
        : value;
  }

  return result;
}

module.exports = { mergeConfigs };
