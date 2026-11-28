import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' so the site works from any path, including a preview address or a static host's sub-folder (WEB-001, WEB-015).
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { target: 'es2022', chunkSizeWarningLimit: 1500 },
});
