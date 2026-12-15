const fs = require('fs')
const h = 'C:/Users/44762/.dsh/profiles'
function directives(file) {
  const t = fs.readFileSync(file, 'utf8')
  const i = t.indexOf('extraDirectives:')
  if (i < 0) return null
  let rest = t.slice(i + 'extraDirectives:'.length)
  const stop = rest.search(/\r?\n\s*- id:/)
  if (stop >= 0) rest = rest.slice(0, stop)
  const out = []
  const re = /"((?:[^"\\]|\\.)*)"/g
  let m
  while ((m = re.exec(rest))) out.push(m[1].replace(/\\"/g, '"').replace(/\s+/g, ' ').trim())
  return out
}
const a = directives(h + '/p8-r18/cordis.patch.yml')
const b = directives(h + '/p8-human-trial/cordis.patch.yml')
console.log('r18 条数=' + a.length + '  trial 条数=' + b.length)
let same = a.length === b.length
for (let i = 0; i < Math.max(a.length, b.length); i++) {
  if (a[i] !== b[i]) {
    same = false
    console.log('差异 @' + i)
    console.log(' r18: ' + String(a[i]).slice(0, 120))
    console.log(' trial: ' + String(b[i]).slice(0, 120))
    break
  }
}
console.log('extraDirectives 语义相同=' + same)
const pa = /planFirst:[\s\S]{0,80}?enabled:\s*true[\s\S]{0,60}?maxDenialsPerTurn:\s*1/.test(fs.readFileSync(h + '/p8-r18/cordis.patch.yml', 'utf8'))
const pb = /planFirst:[\s\S]{0,80}?enabled:\s*true[\s\S]{0,60}?maxDenialsPerTurn:\s*1/.test(fs.readFileSync(h + '/p8-human-trial/cordis.patch.yml', 'utf8'))
console.log('planFirst r18=' + pa + ' trial=' + pb)
