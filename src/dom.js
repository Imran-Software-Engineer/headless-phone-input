// Vanilla DOM adapter: attach the headless field to any <input>. You own the markup and CSS.
import { createPhoneField } from './field.js'

/**
 * @param {HTMLInputElement} input
 * @param {Parameters<typeof createPhoneField>[0]} options
 * @returns {{ field, destroy: () => void }}
 */
export function attachPhoneInput(input, options) {
  const field = createPhoneField({ ...options, value: options.value ?? input.value })
  const apply = () => {
    const p = field.getInputProps()
    input.type = 'tel'
    input.inputMode = 'tel'
    if (!input.autocomplete) input.autocomplete = 'tel'
    input.value = p.value
    p['aria-invalid'] ? input.setAttribute('aria-invalid', 'true') : input.removeAttribute('aria-invalid')
    'data-valid' in p && p['data-valid'] !== undefined
      ? input.setAttribute('data-valid', '')
      : input.removeAttribute('data-valid')
  }
  const onInput = () => {
    const { value, caret, blocked } = field.setValue(input.value, input.selectionStart ?? input.value.length)
    input.value = value
    try { input.setSelectionRange(caret, caret) } catch {}
    apply()
    if (blocked) {
      input.dispatchEvent(new CustomEvent('phoneblock', { detail: field.getState(), bubbles: true }))
      return
    }
    input.dispatchEvent(new CustomEvent('phonechange', { detail: field.getState(), bubbles: true }))
  }
  const onBlur = () => field.setTouched(true)
  input.addEventListener('input', onInput)
  input.addEventListener('blur', onBlur)
  const unsub = field.subscribe(apply) // keeps <input> in sync after setCountry()
  apply()
  return { field, destroy: () => { input.removeEventListener('input', onInput); input.removeEventListener('blur', onBlur); unsub() } }
}
