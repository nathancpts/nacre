import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/** Espaces insécables avant « : ; ? ! % » et dans les guillemets, posés à la compilation (sans effet sur le code : ce sont des blancs pour JavaScript). */
const typographie: Plugin = {
  name: 'typographie', apply: 'build', enforce: 'pre',
  transform: (code, id) => (/\/src\/.+\.tsx?$/.test(id) && !id.endsWith('parse.ts') ? { code: code.replace(/ ([:;?!%»])/g, '\u00a0$1').replace(/« /g, '«\u00a0'), map: null } : undefined),
};

export default defineConfig({
  base: './',
  plugins: [typographie, react()],
  build: { target: 'chrome100', assetsInlineLimit: 0, chunkSizeWarningLimit: 2500, modulePreload: false },
  server: { host: true },
});
