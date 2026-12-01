import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  root,
  plugins: [react(), tailwindcss()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: true,
    proxy: {
      '/api': 'http://localhost:3000',
      // Brand and course imagery lives at the repo root and is served by
      // Express in production; proxy it in dev so both setups look identical.
      '^/[^/]+\\.(?:png|jpe?g|webp|svg|ico|gif)$': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
    allowedHosts: true,
  },
  build: {
    // Deliberately not "dist"/"build": sandbox snapshots exclude those names.
    outDir: 'site',
    emptyOutDir: true,
    sourcemap: false,
    rolldownOptions: {
      output: {
        // Keep the entry chunk small enough for slow campus connections: React
        // and the icon set change far less often than the application code.
        codeSplitting: {
          groups: [
            {
              name: 'react-vendor',
              test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/,
              minSize: 0,
            },
            {
              name: 'icon-vendor',
              test: /node_modules[\\/]lucide-react[\\/]/,
              minSize: 0,
            },
          ],
        },
      },
    },
  },
});
