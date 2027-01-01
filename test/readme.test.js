import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { transform } from 'esbuild'
import { JSDOM } from 'jsdom'
import { act, createElement } from 'react'

test('React quick start accepts pasted Saudi and Pakistani numbers', async (t) => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8')
  const jsx = readme.split('```jsx\n')[1].split('```')[0]
  const { code } = await transform(jsx, { loader: 'jsx', jsx: 'automatic' })
  // Data URLs need absolute imports, including the JSX runtime.
  const source = code.replace(/from "([^"]+)"/g, (_, id) => `from "${import.meta.resolve(id)}"`)
  const { default: PhoneInput } = await import('data:text/javascript,' + encodeURIComponent(source))

  const { window } = new JSDOM('<main></main>')
  global.window = window
  if (!global.navigator) {
    global.navigator = window.navigator
    t.after(() => { delete global.navigator })
  }
  global.document = window.document
  global.IS_REACT_ACT_ENVIRONMENT = true
  const { createRoot } = await import('react-dom/client')
  const root = createRoot(document.querySelector('main'))
  t.after(() => {
    act(() => root.unmount())
    window.close()
    delete global.window
    delete global.document
    delete global.IS_REACT_ACT_ENVIRONMENT
  })
  act(() => root.render(createElement(PhoneInput)))
  const input = document.querySelector('input')
  const setValue = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
  for (const [data, expected] of [
    ['0512345678', '+966512345678'],
    ['+92 300 1234567', '+923001234567'],
    ['+٩٦٦ ٥١٢٣٤٥٦٧٨', '+966512345678'],
    ['+٩٢ ٣٠٠ ١٢٣٤٥٦٧', '+923001234567'],
  ]) {
    act(() => {
      setValue.call(input, data)
      input.dispatchEvent(new window.InputEvent('input', { bubbles: true, inputType: 'insertFromPaste', data }))
    })
    assert.equal(document.querySelector('output').textContent, expected, data)
  }
})
