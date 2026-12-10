// Every demo on the page uses the SAME headless engine; only the surrounding markup/CSS differs.
import { attachPhoneInput } from 'headless-phone-input/dom'
import SA from 'headless-phone-input/countries/SA'
import AE from 'headless-phone-input/countries/AE'
import EG from 'headless-phone-input/countries/EG'
import IN from 'headless-phone-input/countries/IN'
import PK from 'headless-phone-input/countries/PK'
import US from 'headless-phone-input/countries/US'
import CA from 'headless-phone-input/countries/CA'
import GB from 'headless-phone-input/countries/GB'
import DE from 'headless-phone-input/countries/DE'
import FR from 'headless-phone-input/countries/FR'
import TR from 'headless-phone-input/countries/TR'
import JP from 'headless-phone-input/countries/JP'
import BR from 'headless-phone-input/countries/BR'
import AU from 'headless-phone-input/countries/AU'
import NG from 'headless-phone-input/countries/NG'
import ZA from 'headless-phone-input/countries/ZA'

const COUNTRIES = [SA, AE, EG, IN, PK, US, CA, GB, DE, FR, TR, JP, BR, AU, NG, ZA]

type Labels = { blocked: string; types: Record<string, string>; errors: Record<string, string>; valid: string; invalid: string; waiting: string }

const fields = new Map<string, ReturnType<typeof attachPhoneInput>['field']>()

function mount(root: HTMLElement, labels: Labels) {
  const input = root.querySelector<HTMLInputElement>('input[type=tel], input')!
  const select = root.querySelector<HTMLSelectElement>('select')!
  const out = root.querySelector<HTMLElement>('[data-out]')
  const lang = root.dataset.lang ?? 'en'
  const start = root.dataset.country ?? 'SA'

  const { field } = attachPhoneInput(input, { countries: COUNTRIES, defaultCountry: start, locale: lang, strict: root.dataset.strict === 'on' })
  if (root.id) fields.set(root.id, field)
  for (const o of field.countryOptions()) {
    const opt = document.createElement('option')
    opt.value = o.id
    opt.textContent = `${o.flag} ${o.name} ${o.dial}`
    select.append(opt)
  }
  select.value = start

  const set = (id: string, v: string) => {
    const el = out?.querySelector<HTMLElement>(`[data-k="${id}"]`)
    if (el) el.textContent = v || '—'
  }
  const render = () => {
    const s = field.getState()
    if (s.country) select.value = s.country
    const cur = field.getCountry()
    root.querySelectorAll('[data-flag]').forEach((e) => (e.textContent = cur.flag))
    root.querySelectorAll('[data-dial]').forEach((e) => (e.textContent = cur.dial))
    root.dataset.state = s.empty ? 'empty' : s.valid ? 'valid' : 'invalid'
    const st = root.querySelector<HTMLElement>('[data-status]')
    if (st) st.textContent = s.empty ? '' : s.valid ? labels.valid : `${labels.invalid}: ${labels.errors[s.error ?? 'invalid'] ?? ''}`
    if (!out) return
    set('valid', s.empty ? labels.waiting : s.valid ? labels.valid : labels.invalid)
    set('e164', s.e164)
    set('type', s.type ? labels.types[s.type] : '')
    set('national', s.valid ? s.format('national') : '')
    set('international', s.valid ? s.format('international') : '')
    set('error', s.error && !s.empty ? labels.errors[s.error] ?? s.error : '')
  }
  field.subscribe(render)
  const msg = root.id ? document.querySelector<HTMLElement>(`[data-blocked-for="${root.id}"]`) : null
  let timer: number | undefined
  input.addEventListener('phoneblock', () => {
    if (!msg) return
    msg.textContent = labels.blocked
    clearTimeout(timer)
    timer = window.setTimeout(() => (msg.textContent = ''), 3000)
  })
  select.addEventListener('change', () => {
    field.setCountry(select.value)
    input.focus()
  })
  render()
}

const labels: Labels = JSON.parse(document.getElementById('demo-labels')!.textContent!)
document.querySelectorAll<HTMLElement>('[data-demo]').forEach((el) => mount(el, labels))

// copy-to-clipboard for the install command
document.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach((b) =>
  b.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(b.dataset.copy!)
      const old = b.textContent
      b.textContent = b.dataset.done!
      setTimeout(() => (b.textContent = old), 1500)
    } catch {}
  }),
)

// try-it chips fill the playground
document.querySelectorAll<HTMLButtonElement>('[data-fill]').forEach((b) =>
  b.addEventListener('click', () => {
    const input = document.querySelector<HTMLInputElement>('[data-demo="play"] input')!
    input.value = b.dataset.fill!
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.focus()
  }),
)

// configurator: position + what to show, applied as data attributes the CSS reads
document.querySelectorAll<HTMLInputElement>('input[data-ctl]').forEach((r) =>
  r.addEventListener('change', () => {
    if (r.checked) document.getElementById(r.dataset.target!)!.dataset[r.dataset.ctl!] = r.value
  }),
)

// field.isValid() demo
document.querySelectorAll<HTMLButtonElement>('[data-isvalid]').forEach((b) =>
  b.addEventListener('click', () => {
    const id = b.dataset.isvalid!
    const out = document.querySelector<HTMLElement>(`[data-isvalid-out="${id}"]`)!
    out.textContent = String(fields.get(id)!.isValid())
  }),
)

// strict typing toggle
document.querySelectorAll<HTMLInputElement>('[data-strict-toggle]').forEach((c) =>
  c.addEventListener('change', () => fields.get(c.dataset.target!)!.setStrict(c.checked)),
)
