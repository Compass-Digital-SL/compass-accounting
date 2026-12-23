import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://compass-accounting.vercel.app',
  trailingSlash: 'always',
  integrations: [sitemap()],
  // Keep scripts in files so the content security policy in vercel.json can stay strict.
  vite: { build: { assetsInlineLimit: 0 } },
});
