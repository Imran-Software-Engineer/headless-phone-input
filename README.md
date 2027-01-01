# headless-phone-input

Headless phone number input and validation for **every country**. No markup, no CSS, no bundled country list: you design the UI, and you import only the countries you need. A tiny, tree-shakeable alternative to libphonenumber-based components.

[Live demo](https://headless-phone-input.vercel.app/) · [Documentation](https://headless-phone-input.vercel.app/docs/)

```sh
npm i headless-phone-input
```

## React quick start

Try `0512345678` for Saudi Arabia (+966) or `+92 300 1234567` for Pakistan (+92).
The hook detects international numbers starting with `+`. This example also converts
Arabic-Indic digits to ASCII when you type or paste.

```jsx
import { usePhoneInput } from 'headless-phone-input/react'
import SA from 'headless-phone-input/countries/SA'
import PK from 'headless-phone-input/countries/PK'

export default function PhoneInput() {
  const { inputProps, state } = usePhoneInput({ countries: [SA, PK], defaultCountry: 'SA' })

  function handleChange(event) {
    const input = event.target
    if (/[٠-٩]/.test(input.value)) {
      const caret = input.selectionStart
      input.value = input.value.replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 0x660))
      input.setSelectionRange(caret, caret)
    }
    inputProps.onChange(event)
  }

  return (
    <div>
      <label>Phone <input {...inputProps} onChange={handleChange} /></label>
      <output>{state.valid ? state.e164 : ''}</output>
    </div>
  )
}
```

## JavaScript quick start

```js
import { createPhoneField } from 'headless-phone-input'
import SA from 'headless-phone-input/countries/SA'
import GB from 'headless-phone-input/countries/GB'

const field = createPhoneField({ countries: [SA, GB], defaultCountry: 'SA' })
field.setValue('0512345678')
field.getState()
// { valid: true, e164: '+966512345678', type: 'm', country: 'SA', error: null, ... }
```

## Why

- **Headless.** State, formatting, caret handling and a11y attributes. Your markup, your design system.
- **Small.** Pay per country. Measured with esbuild, minified + gzip (`npm run size`):

| Bundle | gzip |
|---|---|
| validate + format, 1 country | 1.2 kB |
| full field controller (incl. strict mode), 1 country | 3.8 kB |
| field controller, 5 countries | 7.2 kB |
| field controller, **all 245 countries** | 43.6 kB |
| libphonenumber-js/min | 29.5 kB |
| libphonenumber-js/max | 49.6 kB |

  Most forms need a handful of countries. If you need all of them, the saving is small (all-countries is ~12% below libphonenumber-js/max), so be honest with yourself about your case.
- **Accurate, from the same data.** Built from Google's libphonenumber metadata (Apache 2.0).
  Tested on all 245 regions: every Google example number validates; national and international
  formatting match libphonenumber-js on 99%+ of examples; as-you-type matches on 95%+ (see `test/`).
- **Platform-native extras.** Country names via `Intl.DisplayNames`, flags via emoji. Zero bytes shipped.

## API

Core (no DOM): `parse`, `isValid`, `format`, `formatAsYouType`, `mapCaret`, `countryName`, `flag`.

```js
import { parse } from 'headless-phone-input'
const r = parse('+44 20 7946 0958', GB)
r.valid, r.type, r.e164            // true, 'f', '+442079460958'
r.format('national')               // '020 7946 0958'
r.error                            // null | 'empty' | 'too-short' | 'too-long' | 'invalid' | 'unsupported-country'
```

Shared calling codes (+1, +44, ...): pass every region you support, e.g. `parse(n, [US, CA])`.
`headless-phone-input/calling-codes` lists which regions share a code.
Lazy load: `const US = await loadCountry('US')` from `headless-phone-input/load`.

Field controller: `createPhoneField({ countries, defaultCountry, value, locale, onChange })`
gives `getState()`, `isValid()`, `getCountry()`, `setValue(raw, caret)`, `setCountry(id)`, `countryOptions()`, `subscribe()`, `getInputProps()`.

`isValid()` returns a boolean (no built-in tick or error styling: call it on submit or blur). `getCountry()` returns `{ id, name, flag, dial }` for the country in effect, so you can render a flag and/or dial code as a prefix or postfix inside the same box as the input, however you like. Flags are emoji (some Windows setups render them as letters); use `id` to render your own flag images if that matters.

### DOM

```js
import { attachPhoneInput } from 'headless-phone-input/dom'
const { field, destroy } = attachPhoneInput(inputEl, { countries: [SA, GB] })
inputEl.addEventListener('phonechange', (e) => console.log(e.detail.e164))
```

## Strict mode: stop impossible digits as the user types

```js
const field = createPhoneField({ countries: [SA], defaultCountry: 'SA', strict: true })
// A Saudi mobile can only start with 5 (or 1, 8, 9 for other number types).
// Typing 2 or 3 does nothing: the field keeps its previous value and caret.
```

`strict` is off by default. With it on, the field refuses any input that can never become a valid number: a wrong leading digit, a digit past the maximum length, or a country code you did not load. Deleting is always allowed. Pasting a whole number that cannot be valid is rejected as a whole. Toggle it later with `field.setStrict(true/false)`.
Get notified with `onBlock({ attempted, value })`, or the `phoneblock` event from the DOM adapter, to show your own hint.

It works by turning each country's validation pattern into a "could this still become valid?" pattern. `npm test` checks it never rejects a prefix of any Google example number, and `scripts/prefix-check.mjs` checks it against about 1.4 million prefixes of numbers libphonenumber-js accepts (zero wrongly rejected). Like validation, it is only as current as the metadata, so a brand-new number range will be blocked until you update. Countries whose trunk prefix is rewritten while typing (for example Argentina and Brazil) are not restricted. Costs about 1 kB gzip.

## Data and updates

`npm run build:data` regenerates `src/countries/*` from `data/PhoneNumberMetadata.xml`. Replace that file with the latest from
[google/libphonenumber](https://github.com/google/libphonenumber) to update. Like every library built on this data, validity can lag real numbering plans, and some ranges are simplified upstream.

## Not yet

Vue adapter, number-type filtering helpers, short/emergency numbers, geocoding and carrier lookup, example/placeholder numbers. International formatting uses Google's separators (for NANP: `+1 650-253-0000`), which differ from libphonenumber-js's spaces.

License: Apache-2.0 (see NOTICE for data attribution).

Copyright © 2026-present. Made by Muhammad Imran Aslam.
