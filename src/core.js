// headless-phone-input core. No DOM, no globals, no bundled country data:
// you import only the countries you need and pass them in.

import { prefixSource } from './prefix.js'

const re = new Map()
const rx = (src) => {
  let r = re.get(src)
  if (!r) re.set(src, (r = new RegExp(src)))
  return r
}
const full = (src) => rx(`^(?:${src})$`)
const head = (src) => rx(`^(?:${src})`)
const list = (c) => (Array.isArray(c) ? c : [c])

/** Strip the trunk (national) prefix, following libphonenumber's safeguards. */
function stripPrefix(n, c, typing) {
  const p = c.npp ?? c.np
  if (!p) return n
  const m = head(p).exec(n)
  if (!m) return n
  const out =
    !typing && c.npt && m.length > 1 && m[m.length - 1] != null
      ? n.replace(head(p), c.npt)
      : n.slice(m[0].length)
  // keep the original if it was already viable but the stripped form is not
  if (full(c.gen).test(n) && !full(c.gen).test(out)) return n
  return out
}

function classify(n, c) {
  const len = c.len
  let type = null
  const possible = len.includes(n.length)
  if (possible && full(c.gen).test(n)) {
    for (const k in c.t) if (full(c.t[k]).test(n)) { type = k; break }
  }
  let error = null
  if (!n) error = 'empty'
  else if (type === null) {
    if (n.length < len[0]) error = 'too-short'
    else if (n.length > len[len.length - 1]) error = 'too-long'
    else error = possible ? 'invalid' : 'invalid-length'
  }
  return { possible, valid: type !== null, type, error }
}

function pickFormat(n, c, intl) {
  for (const f of c.fmt) {
    if (intl && f[4] === 'NA') continue
    const ld = f[2]
    if (ld.length && !head(ld[ld.length - 1]).test(n)) continue
    if (full(f[0]).test(n)) return f
  }
  return null
}

/** Format a national number. style: 'national' | 'international' | 'e164' */
export function format(national, c, style = 'international') {
  if (style === 'e164') return `+${c.cc}${national}`
  const intl = style === 'international'
  const f = pickFormat(national, c, intl)
  if (!f) return intl ? `+${c.cc} ${national}` : national
  let tpl = f[1]
  if (intl) {
    if (f[4]) tpl = f[4]
  } else {
    const rule = f[3] || c.rule
    if (rule && c.np) tpl = tpl.replace('$1', rule.replace('$NP', c.np).replace('$FG', '$1'))
  }
  const out = national.replace(full(f[0]), tpl)
  return intl ? `+${c.cc} ${out}` : out
}

/**
 * Parse and validate. `countries` is one country or an array (pass several when a
 * calling code is shared, e.g. [US, CA]). `defaultCountry` is a country id or object,
 * used for numbers typed without +countryCode.
 */
export function parse(input, countries, defaultCountry) {
  const all = list(countries)
  const raw = String(input ?? '').trim()
  const digits = raw.replace(/\D/g, '')
  const intl = /^(\+|00)/.test(raw)
  let pool, body
  if (intl) {
    pool = all.filter((c) => digits.slice(raw.startsWith('+') ? 0 : 2).startsWith(c.cc))
    const d = raw.startsWith('+') ? digits : digits.slice(2)
    if (!pool.length) return { country: null, valid: false, possible: false, type: null, error: 'unsupported-country', national: '', e164: '' }
    body = (c) => d.slice(c.cc.length)
  } else {
    const def =
      typeof defaultCountry === 'string' ? all.find((c) => c.id === defaultCountry) : defaultCountry
    const c = def ?? all[0]
    pool = [c]
    body = () => digits
  }
  let best = null
  for (const c of pool) {
    const n = stripPrefix(body(c), c)
    const r = classify(n, c)
    const res = { country: c.id, countryCode: c.cc, national: n, ...r, e164: n ? `+${c.cc}${n}` : '', _c: c }
    if (r.valid) { best = res; break }
    if (!best || (c.main && !best._c.main) || (c.ld && head(c.ld).test(n) && !(best._c.ld && head(best._c.ld).test(best.national)))) best = res
  }
  const { _c, ...out } = best
  return Object.defineProperty(out, 'format', {
    value: (style) => format(out.national, _c, style),
    enumerable: false,
  })
}

export const validate = parse
export const isValid = (input, countries, defaultCountry) => parse(input, countries, defaultCountry).valid

/** Split "(\d{2})(\d{3})(\d{1,4})" into group sizes [2,3,4] (max size for ranges). */
function groupSizes(pattern) {
  const sizes = []
  const g = /\(\\d(?:\{(\d+)(?:,(\d+))?\})?\)/g
  let m, last = 0
  while ((m = g.exec(pattern))) {
    if (m.index !== last) return null
    last = g.lastIndex
    sizes.push(m[1] ? +(m[2] ?? m[1]) : 1)
  }
  return last === pattern.length && sizes.length ? sizes : null
}

function partial(n, c, intl) {
  if (n.length < 3) return n
  let f = null
  for (const row of c.fmt) {
    const ld = row[2]
    if (ld.length) {
      const idx = Math.min(n.length - 3, ld.length - 1)
      if (!head(ld[idx]).test(n)) continue
    }
    if (intl && row[4] === 'NA') continue
    const sz = groupSizes(row[0])
    if (sz && sz.reduce((a, b) => a + b, 0) >= n.length) { f = row; break }
  }
  if (!f) return n
  const sizes = groupSizes(f[0])
  const tpl = intl && f[4] && f[4] !== 'NA' ? f[4] : f[1]
  const pieces = []
  let pos = 0
  for (const s of sizes) {
    if (pos >= n.length) break
    pieces.push(n.slice(pos, pos + s))
    pos += s
  }
  const rest = n.slice(pos)
  const parts = tpl.split(/(\$\d)/)
  let out = ''
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i]
    if (/^\$\d$/.test(p)) {
      const piece = pieces[+p[1] - 1]
      if (piece == null) break
      out += piece
    } else if (i === 0 || pieces[(+parts[i - 1][1]) ] != null) out += p
  }
  return (out + (rest ? ' ' + rest : '')).trim()
}

/**
 * Format what the user has typed so far, digit by digit.
 * Returns { value, country, national }. `value` is what to put in the <input>.
 */
export function formatAsYouType(raw, countries, defaultCountry) {
  const all = list(countries)
  const text = String(raw ?? '')
  const hasPlus = /^\s*\+/.test(text)
  const digits = text.replace(/\D/g, '')
  if (hasPlus) {
    if (!digits) return { value: '+', country: null, national: '' }
    // longest matching calling code among supplied countries
    const pool = all.filter((c) => digits.startsWith(c.cc))
    if (!pool.length) {
      return { value: '+' + digits, country: null, national: digits }
    }
    const maxLen = Math.max(...pool.map((c) => c.cc.length))
    const same = pool.filter((c) => c.cc.length === maxLen)
    const ccDigits = digits.slice(maxLen)
    let c = same[0]
    if (same.length > 1) {
      c = same.find((x) => x.main) ?? same[0]
      for (const x of same) if (x.ld && head(x.ld).test(ccDigits) && ccDigits.length >= 1) { c = x; break }
      const hit = same.find((x) => x.ld && head(x.ld).test(ccDigits))
      if (hit) c = hit
    }
    const n = stripPrefix(ccDigits, c, true)
    return { value: `+${c.cc}${n ? ' ' + partial(n, c, true) : ''}`, country: c.id, national: n }
  }
  const def = typeof defaultCountry === 'string' ? all.find((c) => c.id === defaultCountry) : defaultCountry
  const c = def ?? all[0]
  const n = stripPrefix(digits, c, true)
  const typedPrefix = digits.slice(0, digits.length - n.length)
  let value = partial(n, c, false)
  if (typedPrefix) {
    const f = n.length >= 3 ? pickFormatPartial(n, c) : null
    const rule = (f && f[3]) || c.rule
    value = rule && c.np && f ? applyRule(value, rule, c.np, typedPrefix) : typedPrefix + (value ? ' ' + value : '')
  }
  return { value, country: c.id, national: n }
}

function pickFormatPartial(n, c) {
  for (const row of c.fmt) {
    const ld = row[2]
    if (ld.length && !head(ld[Math.min(n.length - 3, ld.length - 1)]).test(n)) continue
    const sz = groupSizes(row[0])
    if (sz && sz.reduce((a, b) => a + b, 0) >= n.length) return row
  }
  return null
}
function applyRule(value, rule, np, typed) {
  // rule like "($NP$FG)" or "$NP$FG": wrap/prefix the first group
  const sp = value.indexOf(' ')
  const first = sp === -1 ? value : value.slice(0, sp)
  const rest = sp === -1 ? '' : value.slice(sp)
  return rule.replace('$NP', typed || np).replace('$FG', first) + rest
}

/**
 * Where should the caret go after reformatting? Keeps it after the same number
 * of digits the user had before it.
 */
export function mapCaret(oldValue, oldCaret, newValue) {
  const before = oldValue.slice(0, oldCaret)
  let k = (before.match(/\d/g) ?? []).length
  if (k === 0) return /^\+/.test(newValue) && /^\s*\+/.test(before) ? 1 : 0
  for (let i = 0; i < newValue.length; i++) {
    if (/\d/.test(newValue[i]) && --k === 0) return i + 1
  }
  return newValue.length
}

/** Localized country name via the platform (zero bytes of bundled names). */
export function countryName(id, locale = 'en') {
  try {
    return new Intl.DisplayNames([locale], { type: 'region' }).of(id) ?? id
  } catch {
    return id
  }
}

/** Flag emoji from a region id, no assets. */
export const flag = (id) =>
  /^[A-Z]{2}$/.test(id) ? String.fromCodePoint(...[...id].map((ch) => 127397 + ch.charCodeAt(0))) : ''

export { createPhoneField } from './field.js'

const prefixCache = new WeakMap()

/**
 * Could these national digits still become a valid number for this country?
 * false means no continuation can ever be valid (wrong first digit, too long, ...).
 * Countries it cannot reason about (unsupported patterns) always return true.
 */
export function isPossiblePrefix(national, c) {
  let r = prefixCache.get(c)
  if (r === undefined) {
    try { r = new RegExp(`^(?:${prefixSource(Object.values(c.t).join('|'))})$`) } catch { r = null }
    prefixCache.set(c, r)
  }
  return r ? r.test(national) : true
}

/**
 * For strict typing: may the user's text, as typed so far, still lead to a valid number?
 * Handles +country-code typing, trunk prefixes and shared calling codes.
 */
export function canContinue(text, countries, defaultCountry) {
  const all = list(countries)
  const digits = String(text ?? '').replace(/\D/g, '')
  if (!digits) return true
  // countries with a transform rule rewrite digits while typing, so we do not second-guess them
  const ok = (n, c) => c.npt || isPossiblePrefix(n, c)
  if (/^\s*\+/.test(text)) {
    if (all.some((c) => c.cc.length > digits.length && c.cc.startsWith(digits))) return true // still typing the code
    const full = all.filter((c) => digits.startsWith(c.cc))
    return full.some((c) => {
      const body = digits.slice(c.cc.length)
      return ok(body, c) || ok(stripPrefix(body, c, true), c)
    })
  }
  const def = typeof defaultCountry === 'string' ? all.find((c) => c.id === defaultCountry) : defaultCountry
  const c = def ?? all[0]
  return ok(stripPrefix(digits, c, true), c)
}
