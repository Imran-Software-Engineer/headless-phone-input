import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createElement as h } from 'react'
import { renderToString } from 'react-dom/server'
import { createPhoneField } from '../src/field.js'
import { attachPhoneInput } from '../src/dom.js'
import { usePhoneInput } from '../src/react.js'
import SA from '../src/countries/SA.js'
import GB from '../src/countries/GB.js'
import US from '../src/countries/US.js'
import CA from '../src/countries/CA.js'

test('field: typing formats, validates, reports errors and e164', () => {
  const seen = []
  const f = createPhoneField({ countries: [SA, GB], defaultCountry: 'SA', onChange: (s) => seen.push(s.valid) })
  assert.equal(f.getState().empty, true)
  assert.equal(f.getState().error, null)
  let r = f.setValue('0512', 4)
  assert.equal(f.getState().error, 'too-short')
  r = f.setValue('0512345678', 10)
  assert.equal(r.value, '051 234 5678')
  assert.equal(f.getState().valid, true)
  assert.equal(f.getState().e164, '+966512345678')
  assert.equal(f.getState().type, 'm')
  assert.equal(seen.at(-1), true)
})

test('field: setCountry switches default and rewrites +code', () => {
  const f = createPhoneField({ countries: [SA, GB], defaultCountry: 'SA' })
  f.setValue('+966512345678')
  assert.equal(f.getState().country, 'SA')
  f.setCountry('GB')
  assert.match(f.getState().value, /^\+44/)
  f.setCountry('NOPE')
  assert.equal(f.getState().defaultCountry, 'GB')
})

test('field: country options are localized, sorted, flag + dial code', () => {
  const f = createPhoneField({ countries: [US, SA, GB, CA], locale: 'en' })
  const o = f.countryOptions()
  assert.deepEqual(o.map((x) => x.id), ['CA', 'SA', 'GB', 'US'])
  assert.equal(o[1].dial, '+966')
  assert.equal(o[1].flag, '🇸🇦')
})

test('field: shared code detects region from typed number', () => {
  const f = createPhoneField({ countries: [US, CA] })
  f.setValue('+1 416 555 0123')
  assert.equal(f.getState().country, 'CA')
})

test('field: input props are accessible (tel, inputmode, aria-invalid)', () => {
  const f = createPhoneField({ countries: [SA], defaultCountry: 'SA' })
  assert.equal(f.getInputProps()['aria-invalid'], undefined)
  f.setValue('0512')
  const p = f.getInputProps()
  assert.equal(p.type, 'tel')
  assert.equal(p.inputMode, 'tel')
  assert.equal(p['aria-invalid'], undefined) // not announced while the user is still typing
  f.setTouched(true)
  assert.equal(f.getInputProps()['aria-invalid'], 'true')
  f.setValue('0512345678')
  assert.equal(f.getInputProps()['aria-invalid'], undefined)
})

test('dom adapter: input event formats, keeps caret, sets aria-invalid, fires phonechange', () => {
  const dom = new JSDOM('<input id="p">')
  global.CustomEvent = dom.window.CustomEvent
  const input = dom.window.document.getElementById('p')
  const { destroy } = attachPhoneInput(input, { countries: [SA], defaultCountry: 'SA' })
  let detail
  input.addEventListener('phonechange', (e) => (detail = e.detail))
  input.value = '0512345678'
  input.setSelectionRange(10, 10)
  input.dispatchEvent(new dom.window.Event('input'))
  assert.equal(input.value, '051 234 5678')
  assert.equal(input.selectionStart, 12)
  assert.equal(input.getAttribute('data-valid'), '')
  assert.equal(input.getAttribute('aria-invalid'), null)
  assert.equal(detail.e164, '+966512345678')
  input.value = '05'
  input.dispatchEvent(new dom.window.Event('input'))
  assert.equal(input.getAttribute('aria-invalid'), null) // still typing
  input.dispatchEvent(new dom.window.Event('blur'))
  assert.equal(input.getAttribute('aria-invalid'), 'true')
  destroy()
})

test('react hook: SSR renders a tel input from initial value', () => {
  function App() {
    const { inputProps, countryOptions, state } = usePhoneInput({ countries: [SA, GB], defaultCountry: 'SA', value: '+966512345678' })
    const { ref, ...rest } = inputProps
    return h('div', null, h('input', rest), h('span', null, state.valid ? 'valid' : 'invalid'), h('i', null, countryOptions.length))
  }
  const html = renderToString(h(App))
  assert.match(html, /type="tel"/)
  assert.match(html, /\+966 51 234 5678/)
  assert.match(html, /valid/)
})

test('field: isValid() and getCountry() for prefix/postfix display', () => {
  const f = createPhoneField({ countries: [SA, GB], defaultCountry: 'SA', locale: 'en' })
  assert.equal(f.isValid(), false)
  assert.deepEqual(f.getCountry(), { id: 'SA', name: 'Saudi Arabia', flag: '🇸🇦', dial: '+966' })
  f.setValue('0512345678')
  assert.equal(f.isValid(), true)
  f.setValue('+442079460958')
  assert.equal(f.getCountry().id, 'GB')
  assert.equal(f.getCountry().dial, '+44')
  f.setValue('+44207')
  assert.equal(f.isValid(), false)
})
