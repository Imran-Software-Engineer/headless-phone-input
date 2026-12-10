// Soundness check: a prefix matcher must NEVER reject a prefix of a truly valid number.
import { readFileSync, readdirSync } from 'node:fs'
import { prefixSource } from '../src/prefix.js'
import { parse } from '../src/core.js'
import { isValidPhoneNumber } from 'libphonenumber-js/max'

const ex = JSON.parse(readFileSync(new URL('../data/examples.json', import.meta.url)))
const ids = readdirSync(new URL('../src/countries/', import.meta.url)).filter((f) => f.endsWith('.js')).map((f) => f.slice(0, -3))
let bailed = [], tested = 0, falseReject = [], bigSrc = 0, maxLen = 0
for (const id of ids) {
  const c = (await import(`../src/countries/${id}.js`)).default
  const union = Object.values(c.t).join('|')
  let rx
  try {
    const src = prefixSource(union)
    maxLen = Math.max(maxLen, src.length)
    rx = new RegExp(`^(?:${src})$`)
  } catch (e) { bailed.push(id + ':' + e.message); continue }
  // 1. every prefix of Google's example numbers
  const nums = Object.values(ex[id])
  // 2. random numbers that libphonenumber says are valid
  for (let i = 0; i < 4000; i++) {
    const len = c.len[Math.floor(Math.random() * c.len.length)]
    const n = Array.from({ length: len }, () => Math.floor(Math.random() * 10)).join('')
    if (isValidPhoneNumber('+' + c.cc + n)) { const r = parse('+' + c.cc + n, [c]); if (r.valid) nums.push(r.national) }
  }
  for (const n of nums) for (let k = 0; k <= n.length; k++) {
    tested++
    if (!rx.test(n.slice(0, k))) { falseReject.push(`${id} ${n} prefix ${n.slice(0, k)}`); break }
  }
}
console.log({ countries: ids.length, bailed: bailed.length, tested, falseRejects: falseReject.length, longestPrefixRegex: maxLen })
console.log('bailed', bailed.slice(0, 20))
console.log('false rejects', falseReject.slice(0, 10))
