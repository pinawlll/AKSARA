import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      // Origin konsisten saat development: klien memanggil /api dan Vite
      // meneruskannya ke Express tanpa perlu CORS di browser.
      '/api': {
        // E2E memakai port API terpisah; default tetap 3000 untuk `npm run dev`.
        target: process.env.VITE_API_PROXY_TARGET ?? 'http://127.0.0.1:3000',
        changeOrigin: true,
      },
    },
  },
});
