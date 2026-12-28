import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://www.richmondrockets.org',
  output: 'static',
  trailingSlash: 'ignore',
  build: { format: 'directory' },
});
