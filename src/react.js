// React adapter: a hook, no components, no styles. react is an optional peer dependency.
import { useRef, useState, useLayoutEffect, useMemo, useCallback, useReducer } from 'react'
import { createPhoneField } from './field.js'

export function usePhoneInput(options) {
  const field = useMemo(() => createPhoneField(options), []) // eslint-disable-line react-hooks/exhaustive-deps
  const [state, setState] = useState(field.getState())
  const inputRef = useRef(null)
  const caret = useRef(null)
  const [, rerender] = useReducer((n) => n + 1, 0)

  useLayoutEffect(() => field.subscribe(setState), [field])
  useLayoutEffect(() => {
    if (caret.current != null && inputRef.current) {
      inputRef.current.setSelectionRange(caret.current, caret.current)
      caret.current = null
    }
  })

  const onChange = useCallback(
    (e) => {
      const el = e.target
      const r = field.setValue(el.value, el.selectionStart ?? el.value.length)
      caret.current = r.caret
      if (r.blocked) rerender() // state is unchanged; re-render so React restores the old value and caret
    },
    [field],
  )
  const onBlur = useCallback(() => field.setTouched(true), [field])

  const p = field.getInputProps()
  return {
    state,
    field,
    country: state.country,
    setCountry: field.setCountry,
    countryOptions: useMemo(() => field.countryOptions(), [field]),
    /** Spread on your own <input {...inputProps} /> */
    inputProps: { ...p, value: state.value, 'aria-invalid': state.touched && state.error && !state.empty ? 'true' : undefined, ref: inputRef, onChange, onBlur },
  }
}
