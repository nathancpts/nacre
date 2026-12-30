import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  build: { target: 'chrome100', assetsInlineLimit: 0, chunkSizeWarningLimit: 2500, modulePreload: false },
  server: { host: true },
});
