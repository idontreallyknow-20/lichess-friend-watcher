import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  // relative paths, so the build works in a folder of any host
  base: './',
  plugins: [react()],
  server: {
    port: 5173,
    open: false,
  },
});
