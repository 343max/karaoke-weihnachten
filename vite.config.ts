import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// GitHub Pages serves project sites from /<repo>/ — the CI build sets BASE_PATH.
const base = process.env.BASE_PATH ?? '/'

// https://vite.dev/config/
export default defineConfig({
  base,
  plugins: [react()],
  server: {
    // tailgate publishes this dev server under its MagicDNS name; Vite rejects
    // unknown Host headers, so allow any host (dev server only, not production).
    allowedHosts: true,
  },
})
