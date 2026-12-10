// Turns Google's PhoneNumberMetadata.xml into one tiny ES module per country.
//   node scripts/build.mjs            all territories
//   node scripts/build.mjs SA IN US   only these
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { XMLParser } from 'fast-xml-parser'

const root = new URL('../', import.meta.url)
const xml = readFileSync(new URL('data/PhoneNumberMetadata.xml', root), 'utf8')
const doc = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@',
  isArray: (n) => ['territory', 'numberFormat', 'leadingDigits'].includes(n),
  parseTagValue: false,
}).parse(xml)
const territories = doc.phoneNumberMetadata.territories.territory

const TYPES = {
  fixedLine: 'f', mobile: 'm', tollFree: 't', premiumRate: 'p',
  sharedCost: 's', voip: 'v', personalNumber: 'n', pager: 'g', uan: 'u', voicemail: 'x',
}
const strip = (s) => String(s ?? '').replace(/\s+/g, '')
const pat = (node) => strip(node?.nationalNumberPattern)

// "6,8,10-12" or "[8-10]" -> [6,8,10,11,12]
function lengths(spec) {
  if (!spec) return []
  const out = []
  for (const part of String(spec).replace(/[\[\]]/g, '').split(',')) {
    const [a, b] = part.split('-').map(Number)
    for (let i = a; i <= (b ?? a); i++) out.push(i)
  }
  return out
}

const want = process.argv.slice(2).map((s) => s.toUpperCase())
const outDir = new URL('src/countries/', root)
rmSync(outDir, { recursive: true, force: true })
mkdirSync(outDir, { recursive: true })

const examples = {}
const meta = {} // id -> [callingCode, isMain]
const dts =
  `import type { CountryData } from '../index'\ndeclare const country: CountryData\nexport default country\n`

const fmtOf = (t) => (t.availableFormats?.numberFormat ?? []).map((f) => {
  const row = [
    f['@pattern'],
    f.format,
    (f.leadingDigits ?? []).map(strip),
    f['@nationalPrefixFormattingRule'] ?? 0,
    f.intlFormat ?? 0,
  ]
  while (row.length > 3 && row[row.length - 1] === 0) row.pop()
  return row
})
const mainFmt = {}
for (const t of territories) if (t['@mainCountryForCode'] === 'true') mainFmt[t['@countryCode']] = fmtOf(t)

for (const t of territories) {
  const id = t['@id']
  if (id === '001' || (want.length && !want.includes(id))) continue
  const g = t.generalDesc
  const types = {}
  const lenSet = new Set(lengths(g.possibleLengths?.['@national']))
  examples[id] = {}
  for (const [name, key] of Object.entries(TYPES)) {
    const p = pat(t[name])
    if (p) types[key] = p
    for (const n of lengths(t[name]?.possibleLengths?.['@national'])) lenSet.add(n)
    const ex = t[name]?.exampleNumber
    if (ex) examples[id][key] = String(ex)
  }
  let fmt = fmtOf(t)
  if (!fmt.length) fmt = mainFmt[t['@countryCode']] ?? []
  const np = t['@nationalPrefix'] ?? ''
  const data = { id, cc: t['@countryCode'] }
  if (np) data.np = np
  const npp = strip(t['@nationalPrefixForParsing'])
  if (npp) data.npp = npp
  if (t['@nationalPrefixTransformRule']) data.npt = t['@nationalPrefixTransformRule']
  if (t['@nationalPrefixFormattingRule']) data.rule = t['@nationalPrefixFormattingRule']
  if (t.leadingDigits?.length) data.ld = strip(t.leadingDigits[0])
  if (t['@mainCountryForCode'] === 'true') data.main = 1
  Object.assign(data, {
    len: [...lenSet].sort((a, b) => a - b),
    gen: pat(g),
    t: types,
    fmt,
  })
  writeFileSync(new URL(`${id}.js`, outDir), `export default ${JSON.stringify(data)}\n`)
  writeFileSync(new URL(`${id}.d.ts`, outDir), dts)
  meta[id] = [data.cc, data.main ? 1 : 0]
}

writeFileSync(new URL('data/examples.json', root), JSON.stringify(examples))
// calling-code -> region ids (main region first). Tiny; tells you which modules to import together.
const byCc = {}
for (const [id, [cc, main]] of Object.entries(meta)) (byCc[cc] ??= []).push([id, main])
const calling = Object.fromEntries(
  Object.entries(byCc).map(([cc, l]) => [cc, l.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map((x) => x[0])]),
)
writeFileSync(new URL('src/calling-codes.js', root), `export default ${JSON.stringify(calling)}\n`)
writeFileSync(
  new URL('src/load.js', root),
  `// Lazy-load a country's data on demand: const US = await loadCountry('US')\n` +
    `export const loadCountry = (id) => import(\`./countries/\${id}.js\`).then((m) => m.default)\n`,
)
console.log('built', Object.keys(meta).length, 'countries')
