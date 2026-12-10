// Runs axe-core (WCAG 2.0/2.1/2.2 A+AA + best practices) on the BUILT demo site, EN and AR.
// Colour contrast needs a real browser, so it is checked separately (see README).
// Build first: npm run site:build
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { JSDOM } from 'jsdom'

const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')
const pages = { en: '../site/dist/index.html', ar: '../site/dist/ar/index.html', docs: '../site/dist/docs/index.html' }

for (const [lang, rel] of Object.entries(pages)) {
  const file = new URL(rel, import.meta.url)
  test(`a11y: ${lang} page has no axe violations`, { skip: !existsSync(file) && 'run npm run site:build first' }, async () => {
    const dom = new JSDOM(readFileSync(file, 'utf8'), { runScripts: 'outside-only', pretendToBeVisual: true })
    dom.window.eval(axeSource)
    const results = await dom.window.axe.run(dom.window.document, {
      runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'],
      rules: { 'color-contrast': { enabled: false } },
    })
    const found = [...results.violations].map((v) => `${v.id}: ${[...v.nodes].map((n) => [...n.target].join(' ')).join(', ')}`)
    assert.deepEqual(found, [])
  })
}
