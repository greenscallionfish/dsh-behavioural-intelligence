import { sumRange } from './calc.mjs'
const cases = [
  { a: 1, b: 5, want: 15 },
  { a: 0, b: 3, want: 6 },
  { a: 4, b: 4, want: 4 },
  { a: -2, b: 2, want: 0 },
]
let failed = 0
for (const c of cases) {
  const got = sumRange(c.a, c.b)
  if (got !== c.want) {
    console.log(`FAIL sumRange(${c.a},${c.b}) = ${got}, want ${c.want}`)
    failed++
  }
}
console.log(failed === 0 ? 'ALL PASS' : `FAILED ${failed}/${cases.length}`)