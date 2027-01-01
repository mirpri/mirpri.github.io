import { defineConfig } from 'astro/config';

export default defineConfig({
  output: 'static',
  devToolbar: {
    enabled: false,
  },
  build: {
    format: 'directory',
  },
  vite: {
    optimizeDeps: {
      exclude: ['@mirpri/shell'],
    },
  },
});
