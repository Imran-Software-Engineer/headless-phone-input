import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { parse, format, formatAsYouType, mapCaret, isValid, flag, countryName } from '../src/core.js'
import { parsePhoneNumberFromString, isValidPhoneNumber as lib } from 'libphonenumber-js/max'
import US from '../src/countries/US.js'
import CA from '../src/countries/CA.js'
import GB from '../src/countries/GB.js'
import SA from '../src/countries/SA.js'
import IN from '../src/countries/IN.js'
import AR from '../src/countries/AR.js'

const examples = JSON.parse(readFileSync(new URL('../data/examples.json', import.meta.url)))
const ids = readdirSync(new URL('../src/countries/', import.meta.url)).filter((f) => f.endsWith('.js')).map((f) => f.slice(0, -3))
const load = async (id) => (await import(`../src/countries/${id}.js`)).default

test('every country: Google example numbers validate, international and national', async () => {
  let n = 0
  for (const id of ids) {
    const c = await load(id)
    for (const num of Object.values(examples[id])) {
      n++
      assert.ok(parse(`+${c.cc}${num}`, [c]).valid, `${id} +${c.cc}${num}`)
    }
  }
  assert.ok(n > 1000)
})

test('type detection matches Google example type (allowing overlapping ranges)', async () => {
  let ok = 0, total = 0
  for (const id of ids) {
    const c = await load(id)
    for (const [k, num] of Object.entries(examples[id])) {
      total++
      if (parse(`+${c.cc}${num}`, [c]).type === k) ok++
    }
  }
  assert.ok(ok / total > 0.99, `${ok}/${total}`)
})

test('agrees with libphonenumber-js/max on random numbers', async () => {
  for (const c of [SA, IN, GB, AR]) {
    let agree = 0
    const N = 3000
    for (let i = 0; i < N; i++) {
      const len = c.len[Math.floor(Math.random() * c.len.length)]
      const num = `+${c.cc}` + Array.from({ length: len }, () => Math.floor(Math.random() * 10)).join('')
      if (parse(num, [c]).valid === lib(num)) agree++
    }
    assert.ok(agree / N > 0.995, `${c.id} ${agree}/${N}`)
  }
})

test('errors: empty, too-short, too-long, invalid, unsupported-country', () => {
  assert.equal(parse('', SA).error, 'empty')
  assert.equal(parse('+96651234', SA).error, 'too-short')
  assert.equal(parse('+9665123456789012', SA).error, 'too-long')
  assert.equal(parse('+966612345678', SA).error, 'invalid')
  assert.equal(parse('+81312345678', SA).error, 'unsupported-country')
  assert.equal(parse('+966512345678', SA).valid, true)
})

test('national input uses default country and strips trunk prefix', () => {
  assert.equal(parse('0512345678', SA).e164, '+966512345678')
  assert.equal(parse('020 7946 0958', GB).e164, '+442079460958')
  assert.equal(parse('+44 (0)20 7946 0958', GB).valid, true)
})

test('shared calling code: US vs CA pick the right region', () => {
  assert.equal(parse('+1 416 555 0123', [US, CA]).country, 'CA')
  assert.equal(parse('+1 650 253 0000', [US, CA]).country, 'US')
  assert.equal(isValid('+16502530000', [CA]), false)
})

test('format: national, international, e164', () => {
  const r = parse('+442079460958', GB)
  assert.equal(r.format('national'), '020 7946 0958')
  assert.equal(r.format('international'), '+44 20 7946 0958')
  assert.equal(r.format('e164'), '+442079460958')
  assert.equal(parse('+16502530000', US).format('national'), '(650) 253-0000')
})

test('format parity with libphonenumber-js across all examples (>99%)', async () => {
  let tot = 0, nat = 0, intl = 0
  for (const id of ids) {
    const c = await load(id)
    for (const num of Object.values(examples[id])) {
      const lp = parsePhoneNumberFromString(`+${c.cc}${num}`)
      if (!lp) continue
      tot++
      if (format(num, c, 'national') === lp.formatNational()) nat++
      if (format(num, c, 'international').replace(/[-.]/g, ' ') === lp.formatInternational()) intl++
    }
  }
  assert.ok(nat / tot > 0.99, `national ${nat}/${tot}`)
  assert.ok(intl / tot > 0.99, `international ${intl}/${tot}`)
})

test('as-you-type: Saudi, UK, US', () => {
  assert.equal(formatAsYouType('+96651', SA).value, '+966 51')
  assert.equal(formatAsYouType('+966512345678', SA).value, '+966 51 234 5678')
  assert.equal(formatAsYouType('02079460958', GB).value, '020 7946 0958')
  assert.equal(formatAsYouType('6502530000', US).value, '(650) 253-0000')
  assert.equal(formatAsYouType('+', SA).value, '+')
  assert.equal(formatAsYouType('', SA).value, '')
})

test('as-you-type parity with libphonenumber-js (international, >95%)', async () => {
  const { AsYouType } = await import('libphonenumber-js/max')
  let tot = 0, ok = 0
  for (const id of ids) {
    const c = await load(id)
    for (const num of Object.values(examples[id])) {
      const full = `+${c.cc}${num}`
      for (let i = 3; i <= full.length; i += 2) {
        tot++
        if (formatAsYouType(full.slice(0, i), [c]).value.replace(/-/g, ' ') === new AsYouType().input(full.slice(0, i))) ok++
      }
    }
  }
  assert.ok(ok / tot > 0.95, `${ok}/${tot}`)
})

test('mapCaret keeps caret after the same digit', () => {
  assert.equal(mapCaret('5123', 3, '51 23'), 4)
  assert.equal(mapCaret('+966', 1, '+966'), 1)
  assert.equal(mapCaret('', 0, ''), 0)
})

test('platform helpers: flag and country name', () => {
  assert.equal(flag('SA'), '🇸🇦')
  assert.match(countryName('SA', 'en'), /Saudi/)
  assert.match(countryName('SA', 'ar'), /السعودية/)
})
