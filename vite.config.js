import react from '@vitejs/plugin-react';
import {defineConfig} from 'vite';
import {fileURLToPath} from 'node:url';
import {stampPwa} from './server/pwa-build.mjs';
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'kartvicio-pwa-version',
      apply: 'build',
      writeBundle({ dir }) { stampPwa(dir); },
    },
  ],
  resolve:{alias:{'@':fileURLToPath(new URL('./src',import.meta.url))}},
  server:{host:'127.0.0.1',port:6300,strictPort:true},
});
