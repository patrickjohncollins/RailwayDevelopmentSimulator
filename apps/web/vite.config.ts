import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' so the site works from a GitHub Pages project path (WEB-015).
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { target: 'es2022', chunkSizeWarningLimit: 1500 },
});
