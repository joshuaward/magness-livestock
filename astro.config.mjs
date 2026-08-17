import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  output: 'static',
  site: 'https://joshuaward.github.io',
  base: '/magness-livestock/',
  integrations: [sitemap()],
});
