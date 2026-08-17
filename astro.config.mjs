import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  output: 'static',
  site: 'https://YOUR_GITHUB_USERNAME.github.io',
  base: '/magness-livestock',
  integrations: [sitemap()],
});
