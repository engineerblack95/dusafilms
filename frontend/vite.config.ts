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
})
