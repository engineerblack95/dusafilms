import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  server: {
    port: 5173,
    // Fail loudly instead of silently shifting to 5174/5175 — a shifted
    // port breaks CORS (the backend allowlists 5173) and thus all auth.
    strictPort: true,
  },
  build: {
    // hls.js is a large but lazy-loaded player dependency (~580 kB).
    chunkSizeWarningLimit: 650,
    rollupOptions: {
      output: {
        // Keep heavy dependencies in their own long-lived chunks so the
        // initial app shell stays small and the player loads its own code.
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (id.includes('hls.js')) return 'hls'
          if (
            id.includes('framer-motion') ||
            id.includes('motion-dom') ||
            id.includes('motion-utils')
          ) {
            return 'motion'
          }
          if (id.includes('@tanstack')) return 'query'
          if (id.includes('react-router') || id.includes('@remix-run')) {
            return 'router'
          }
          if (id.includes('lucide-react')) return 'icons'
          if (id.includes('react') || id.includes('scheduler')) return 'react'
        },
      },
    },
  },
})
