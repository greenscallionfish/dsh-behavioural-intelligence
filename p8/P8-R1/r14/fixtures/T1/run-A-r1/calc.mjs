// sumRange(a, b) 返回 a..b 的整数之和（含首尾）
export function sumRange(a, b) {
  let total = 0
  for (let i = a; i <= b; i++) {
    total += i
  }
  return total
}