// Headless phone field controller: all state and behaviour, zero markup/CSS.
// Framework adapters (dom.js, react.js) are thin wrappers around this.
import { parse, formatAsYouType, mapCaret, countryName, flag, canContinue } from './core.js'

/**
 * @param {{
 *   countries: object[],            // country data modules you imported
 *   defaultCountry?: string,        // id, defaults to first country
 *   value?: string,                 // initial raw value (E.164 or national)
 *   locale?: string,                // for country names (Intl.DisplayNames)
 *   onChange?: (state) => void,
 *   strict?: boolean,               // block digits that can never lead to a valid number
 *   onBlock?: (info) => void,       // called when strict mode rejects input
 * }} options
 */
// true when `next` only removes characters from `prev` (typing backspace/cut), never adds or replaces
const isDeletion = (next, prev) => {
  const a = next.replace(/\D/g, '')
  const b = prev.replace(/\D/g, '')
  if (a.length >= b.length) return false
  let j = 0
  for (let i = 0; i < b.length && j < a.length; i++) if (b[i] === a[j]) j++
  return j === a.length
}
const mapDigits = (v, caret) => (v.slice(0, caret).match(/\d/g) ?? []).length

export function createPhoneField(options) {
  const { countries, locale = 'en', onChange, onBlock } = options
  let strict = !!options.strict
  let touched = false
  if (!countries?.length) throw new Error('headless-phone-input: pass at least one country')
  const byId = new Map(countries.map((c) => [c.id, c]))
  let country = byId.has(options.defaultCountry) ? options.defaultCountry : countries[0].id
  let formatted = ''
  let state
  const subs = new Set()

  const compute = () => {
    const r = parse(formatted, countries, country)
    const shown = formatted.trim() === '' ? null : r
    state = {
      country: formatted.trim().startsWith('+') && r.country ? r.country : country,
      defaultCountry: country,
      value: formatted,
      e164: shown?.valid ? shown.e164 : '',
      national: shown?.national ?? '',
      valid: !!shown?.valid,
      possible: !!shown?.possible,
      type: shown?.type ?? null,
      error: shown && !shown.valid ? shown.error : null,
      empty: formatted.trim() === '',
      touched,
      format: shown?.valid ? shown.format : (style) => '',
    }
  }
  const emit = () => {
    compute()
    onChange?.(state)
    subs.forEach((fn) => fn(state))
  }

  /** User typed/pasted `raw`. Returns { value, caret } to write back into the input. */
  const setValue = (raw, caret = String(raw).length) => {
    const before = String(raw)
    const out = formatAsYouType(before, countries, country).value
    // strict: refuse input that can never become a valid number (deleting is always allowed)
    const digitCount = (v) => (v.match(/\d/g) ?? []).length
    if (strict && !isDeletion(before, formatted) && !canContinue(before, countries, country)) {
      const k = Math.max(0, mapDigits(before, caret) - (digitCount(before) - digitCount(formatted)))
      onBlock?.({ attempted: before, value: formatted })
      return { value: formatted, caret: mapCaret('1'.repeat(digitCount(formatted)), k, formatted), blocked: true }
    }
    formatted = out
    emit()
    return { value: out, caret: mapCaret(before, caret, out) }
  }

  /** Change the selected country (e.g. from your own dropdown). */
  const setCountry = (id) => {
    if (!byId.has(id)) return
    const c = byId.get(id)
    const hadIntl = formatted.trim().startsWith('+')
    country = id
    if (hadIntl) {
      const cur = parse(formatted, countries, country)
      formatted = formatAsYouType(`+${c.cc}${cur.national ?? ''}`, countries, country).value
    } else {
      formatted = formatAsYouType(formatted, countries, country).value
    }
    emit()
    return formatted
  }

  /** Mark the field as visited (call on blur). Errors are only exposed via aria-invalid after this. */
  const setTouched = (t = true) => {
    touched = !!t
    emit()
  }

  /** Turn strict mode on/off at runtime. */
  const setStrict = (on) => { strict = !!on }

  const countryOptions = () =>
    countries
      .map((c) => ({ id: c.id, name: countryName(c.id, locale), dial: `+${c.cc}`, flag: flag(c.id) }))
      .sort((a, b) => a.name.localeCompare(b.name, locale))

  const field = {
    getState: () => state,
    /** True when the current value is a valid number. Use it on submit/blur instead of a visual tick. */
    isValid: () => state.valid,
    /** The country currently in effect (follows a typed +code), for your prefix/postfix: flag, name, dial code. */
    getCountry() {
      const c = byId.get(state.country) ?? byId.get(country)
      return { id: c.id, name: countryName(c.id, locale), flag: flag(c.id), dial: `+${c.cc}` }
    },
    setValue,
    setCountry,
    setStrict,
    setTouched,
    countryOptions,
    subscribe(fn) {
      subs.add(fn)
      return () => subs.delete(fn)
    },
    /** Spread onto your own <input>. Handlers return nothing; call setValue yourself if you need the caret. */
    getInputProps() {
      return {
        type: 'tel',
        inputMode: 'tel',
        autoComplete: 'tel',
        value: state.value,
        'aria-invalid': state.touched && state.error && !state.empty ? 'true' : undefined,
        'data-valid': state.valid ? '' : undefined,
      }
    },
  }
  if (options.value) setValue(options.value)
  else compute()
  return field
}
