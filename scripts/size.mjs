// Real bundle sizes (esbuild, minified, gzip) with enforced budgets. node scripts/size.mjs
import { gzipSync } from 'node:zlib'
import { readdirSync } from 'node:fs'
import { build } from 'esbuild'

const dir = new URL('..', import.meta.url).pathname
async function size(code, external = []) {
  const r = await build({ stdin: { contents: code, resolveDir: dir }, bundle: true, minify: true,
    format: 'esm', write: false, platform: 'browser', external })
  const out = r.outputFiles[0].contents
  return gzipSync(out).length
}
const c = (id) => `import ${id} from './src/countries/${id}.js'`
const rows = [
  // [label, code, budget (gzip bytes) or null]
  ['core: parse+validate+format, SA', `${c('SA')};import {parse} from './src/core.js';console.log(parse('1',SA))`, 2800],
  ['core + as-you-type, SA', `${c('SA')};import {formatAsYouType as f} from './src/core.js';console.log(f('1',SA))`, 2800],
  ['field controller, SA', `${c('SA')};import {createPhoneField as f} from './src/index.js';console.log(f({countries:[SA]}))`, 4100],
  ['dom adapter, SA', `${c('SA')};import {attachPhoneInput as a} from './src/dom.js';console.log(a,SA)`, 4400],
  ['react hook, SA (react external)', `${c('SA')};import {usePhoneInput as a} from './src/react.js';console.log(a,SA)`, 4400],
  ['field controller, US+CA', `${c('US')};${c('CA')};import {createPhoneField as f} from './src/index.js';console.log(f({countries:[US,CA]}))`, 4800],
  ['field controller, 5 countries (SA IN US GB PK)', ['SA','IN','US','GB','PK'].map(c).join(';') + `;import {createPhoneField as f} from './src/index.js';console.log(f({countries:[SA,IN,US,GB,PK]}))`, 7800],
  ['libphonenumber-js/min isValid+format', `import {parsePhoneNumberFromString as f} from 'libphonenumber-js/min';console.log(f)`, null],
  ['libphonenumber-js/max isValid+format', `import {parsePhoneNumberFromString as f} from 'libphonenumber-js/max';console.log(f)`, null],
]
let fail = false
console.log('gzip bytes'.padStart(12), ' budget   what')
for (const [label, code, budget] of rows) {
  const gz = await size(code, ['react'])
  const bad = budget && gz > budget
  if (bad) fail = true
  console.log(String(gz).padStart(12), String(budget ?? '-').padStart(7), '  ' + label + (bad ? '   OVER BUDGET' : ''))
}
const all = readdirSync(new URL('../src/countries/', import.meta.url)).filter((f) => f.endsWith('.js'))
const cc = all.map((f) => f.slice(0, -3))
const code = cc.map(c).join(';') + `;import {createPhoneField as f} from './src/index.js';console.log(f,${cc.join(',')})`
console.log(String(await size(code)).padStart(12), '      -   field controller + ALL ' + cc.length + ' countries (reference only)')
process.exit(fail ? 1 : 0)
