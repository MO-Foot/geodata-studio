import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base relativa: funziona su GitHub Pages (https://<utente>.github.io/<repo>/) e in locale
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { chunkSizeWarningLimit: 1200 },
})
