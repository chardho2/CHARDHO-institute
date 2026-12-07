import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

// Build the same React application for the native WordPress theme. Assets are
// served from the theme's own /dist directory so no rewrites or CDN are needed.
const root = fileURLToPath(new URL('.', import.meta.url));
const outDir = fileURLToPath(new URL('../wordpress/chardho-aspire/dist', import.meta.url));

export default defineConfig({
  root,
  base: '/wp-content/themes/chardho-aspire/dist/',
  plugins: [react(), tailwindcss()],
  build: {
    outDir,
    emptyOutDir: true,
    sourcemap: false,
    rolldownOptions: {
      output: {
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
