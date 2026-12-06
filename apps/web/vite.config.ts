import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' so the site works from any path, including a preview address or a static host's sub-folder (WEB-001, WEB-015).
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    target: 'es2022', chunkSizeWarningLimit: 1500,
    // WLD-016: the home page is the whole Earth; regions.html keeps the region site until stage B replaces it.
    rollupOptions: { input: { main: 'index.html', regions: 'regions.html' } },
  },
});
