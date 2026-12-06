import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' so the site works from any path, including a preview address or a static host's sub-folder (WEB-001, WEB-015).
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    target: 'es2022', chunkSizeWarningLimit: 1500,
    // WLD-001, stage A: earth.html is the One Earth page beside the region site, until stage B replaces the region site.
    rollupOptions: { input: { main: 'index.html', earth: 'earth.html' } },
  },
});
