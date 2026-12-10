import { defineConfig } from 'astro/config'
import sitemap from '@astrojs/sitemap'
import { fileURLToPath } from 'node:url'

const lib = fileURLToPath(new URL('../src', import.meta.url))
export default defineConfig({
  // Placeholder until the real domain exists; override with SITE_URL at build time.
  site: process.env.SITE_URL ?? 'https://headless-phone-input.vercel.app',
  integrations: [sitemap({ i18n: { defaultLocale: 'en', locales: { en: 'en', ar: 'ar' } } })],
  vite: {
    resolve: { alias: { 'headless-phone-input': lib } },
    server: { fs: { allow: ['..'] } },
  },
})
