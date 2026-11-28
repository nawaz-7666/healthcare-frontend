import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

import { cloudflare } from "@cloudflare/vite-plugin";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), cloudflare()],
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, './src') },
  },
  build: {
    // Pages are lazy-loaded (see src/router.tsx). The entry chunk is the shared libraries
    // (React, Base UI, React Router, Zod, TanStack Query): ~725 kB minified, ~230 kB gzipped.
    // Warn only if it grows well beyond that.
    chunkSizeWarningLimit: 900,
  },
})