import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/ask/',
  plugins: [react()],
  build: { outDir: 'dist', assetsDir: 'assets' },
});
