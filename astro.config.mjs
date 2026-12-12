// @ts-check
import { defineConfig, fontProviders } from 'astro/config';
import sitemap from '@astrojs/sitemap';

/** @param {string} file */
const local = (file) => `./src/assets/fonts/${file}`;

// Salida estática (Cloudflare Pages u otro hosting estático) para smarthydro.app
export default defineConfig({
  site: 'https://smarthydro.app',
  output: 'static',
  trailingSlash: 'ignore',
  integrations: [
    sitemap({
      filter: (page) => !page.includes('/404'),
      changefreq: 'monthly',
      priority: 1,
      lastmod: new Date(),
    }),
  ],
  fonts: [
    {
      provider: fontProviders.local(),
      name: 'Lato',
      cssVariable: '--font-lato',
      fallbacks: ['sans-serif'],
      options: {
        variants: [
          { src: [local('lato-latin-400-normal.woff2')], weight: 400, style: 'normal' },
          { src: [local('lato-latin-700-normal.woff2')], weight: 700, style: 'normal' },
          { src: [local('lato-latin-900-normal.woff2')], weight: 900, style: 'normal' },
        ],
      },
    },
    {
      provider: fontProviders.local(),
      name: 'Roboto',
      cssVariable: '--font-roboto',
      fallbacks: ['sans-serif'],
      options: {
        variants: [
          { src: [local('roboto-latin-400-normal.woff2')], weight: 400, style: 'normal' },
          { src: [local('roboto-latin-500-normal.woff2')], weight: 500, style: 'normal' },
        ],
      },
    },
  ],
  vite: {
    build: {
      cssCodeSplit: true,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules/three')) return 'three';
          },
        },
      },
    },
  },
});
