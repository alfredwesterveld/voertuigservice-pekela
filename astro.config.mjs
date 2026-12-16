// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import icon from 'astro-icon';
import tailwindcss from '@tailwindcss/vite';

// https://astro.build/config
export default defineConfig({
  site: 'https://www.voertuigservice.nl',
  build: {
    // Keep CSS external so the strict CSP in public/_headers needs no style hashes.
    inlineStylesheets: 'never',
  },
  integrations: [sitemap(), icon()],
  vite: {
    plugins: [tailwindcss()],
    build: {
      // Never inline JS or assets: the strict CSP in public/_headers only allows same-origin files.
      assetsInlineLimit: 0,
    },
  },
});
