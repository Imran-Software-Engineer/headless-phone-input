import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createPhoneField } from '../src/field.js'
import { attachPhoneInput } from '../src/dom.js'
import { isPossiblePrefix, canContinue } from '../src/core.js'
import SA from '../src/countries/SA.js'
import GB from '../src/countries/GB.js'
import US from '../src/countries/US.js'
import CA from '../src/countries/CA.js'

test('isPossiblePrefix: Saudi numbers start with 1, 5, 8 or 9 only', () => {
  for (const d of '2346700') if (d !== '0' ) assert.equal(isPossiblePrefix(d, SA), false, d)
  for (const d of '1589') assert.equal(isPossiblePrefix(d, SA), true, d)
  assert.equal(isPossiblePrefix('', SA), true)
  assert.equal(isPossiblePrefix('50', SA), true)
  assert.equal(isPossiblePrefix('5123456789', SA), false) // 10 digits starting 5: too long
  assert.equal(isPossiblePrefix('512345678', SA), true)
})

test('strict field: blocks 2 and 3 for Saudi, allows 5', () => {
  const f = createPhoneField({ countries: [SA], defaultCountry: 'SA', strict: true })
  let r = f.setValue('2', 1)
  assert.equal(r.blocked, true)
  assert.equal(r.value, '')
  assert.equal(f.getState().value, '')
  r = f.setValue('3', 1)
  assert.equal(r.blocked, true)
  r = f.setValue('5', 1)
  assert.equal(r.blocked, undefined)
  assert.equal(f.getState().national, '5')
})

test('strict field: trunk 0 then invalid digit is blocked, state kept', () => {
  const f = createPhoneField({ countries: [SA], defaultCountry: 'SA', strict: true })
  f.setValue('05', 2)
  const before = f.getState().value
  const r = f.setValue(before + '', before.length) // no change
  assert.equal(r.blocked, undefined)
  f.setValue('0', 1)
  const r2 = f.setValue('02', 2)
  assert.equal(r2.blocked, true)
  assert.equal(f.getState().value, '0')
})

test('strict field: stops at maximum length, still allows deleting', () => {
  const f = createPhoneField({ countries: [SA], defaultCountry: 'SA', strict: true })
  f.setValue('0512345678', 10)
  assert.equal(f.getState().valid, true)
  const v = f.getState().value
  const r = f.setValue(v + '9', v.length + 1)
  assert.equal(r.blocked, true)
  assert.equal(f.getState().value, v)
  const d = f.setValue(v.slice(0, -1), v.length - 1) // delete one
  assert.equal(d.blocked, undefined)
  assert.equal(f.getState().national.length, 8)
})

test('strict field: typing +code, partial code and unsupported code', () => {
  const f = createPhoneField({ countries: [SA, GB], defaultCountry: 'SA', strict: true })
  assert.equal(f.setValue('+', 1).blocked, undefined)
  assert.equal(f.setValue('+9', 2).blocked, undefined) // could become +966
  assert.equal(f.setValue('+96', 3).blocked, undefined)
  assert.equal(f.setValue('+8', 2).blocked, true) // no supported code starts with 8
  f.setValue('+966', 4)
  assert.equal(f.setValue('+9662', 5).blocked, true)
  assert.equal(f.setValue('+9665', 5).blocked, undefined)
})

test('strict field: pasting a valid number works, pasting a bad one is rejected whole', () => {
  const f = createPhoneField({ countries: [SA], defaultCountry: 'SA', strict: true })
  assert.equal(f.setValue('+966512345678').blocked, undefined)
  assert.equal(f.getState().valid, true)
  const g = createPhoneField({ countries: [SA], defaultCountry: 'SA', strict: true })
  assert.equal(g.setValue('0212345678').blocked, true)
  assert.equal(g.getState().value, '')
})

test('strict is off by default and can be toggled at runtime', () => {
  const f = createPhoneField({ countries: [SA], defaultCountry: 'SA' })
  assert.equal(f.setValue('2', 1).blocked, undefined)
  f.setValue('', 0)
  f.setStrict(true)
  assert.equal(f.setValue('2', 1).blocked, true)
})

test('strict with shared calling code US/CA: area code rules', () => {
  const f = createPhoneField({ countries: [US, CA], defaultCountry: 'US', strict: true })
  assert.equal(f.setValue('0', 1).blocked, true) // NANP area codes cannot start with 0
  assert.equal(f.setValue('6', 1).blocked, undefined)
})

test('onBlock callback and DOM phoneblock event; input is reverted', () => {
  const dom = new JSDOM('<input id="p">')
  global.CustomEvent = dom.window.CustomEvent
  const input = dom.window.document.getElementById('p')
  const blocks = []
  attachPhoneInput(input, { countries: [SA], defaultCountry: 'SA', strict: true, onBlock: (i) => blocks.push(i.attempted) })
  let evt = 0
  input.addEventListener('phoneblock', () => evt++)
  input.value = '2'
  input.setSelectionRange(1, 1)
  input.dispatchEvent(new dom.window.Event('input'))
  assert.equal(input.value, '')
  assert.deepEqual(blocks, ['2'])
  assert.equal(evt, 1)
  input.value = '5'
  input.setSelectionRange(1, 1)
  input.dispatchEvent(new dom.window.Event('input'))
  assert.equal(input.value, '5')
  assert.equal(evt, 1)
})

test('canContinue never rejects any prefix of Google example numbers (all countries)', async () => {
  const { readFileSync, readdirSync } = await import('node:fs')
  const ex = JSON.parse(readFileSync(new URL('../data/examples.json', import.meta.url)))
  const ids = readdirSync(new URL('../src/countries/', import.meta.url)).filter((f) => f.endsWith('.js')).map((f) => f.slice(0, -3))
  for (const id of ids) {
    const c = (await import(`../src/countries/${id}.js`)).default
    for (const num of Object.values(ex[id])) {
      for (let k = 1; k <= num.length; k++) {
        assert.ok(canContinue('+' + c.cc + num.slice(0, k), [c]), `${id} +${c.cc}${num.slice(0, k)}`)
      }
    }
  }
})
