import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
export default defineConfig({
  base: './',
  plugins: [react(), viteSingleFile()],
  // Vite 8 defaults to Safari 16.4+; keep supporting older iPhones as before
  build: { target: ['es2020', 'edge88', 'firefox78', 'chrome87', 'safari14'] },
});
