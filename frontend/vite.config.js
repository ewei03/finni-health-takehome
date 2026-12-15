import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The Flask port. Defaults to 5001 (not 5000: macOS AirPlay Receiver listens
// on 5000). The end-to-end tests set API_PORT to run against their own server.
const apiPort = process.env.API_PORT ?? 5001

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Forward API calls to the Flask dev server (backend/, `flask run`).
    proxy: {
      '/api': `http://localhost:${apiPort}`,
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
    include: ['src/**/*.test.{js,jsx}'], // e2e/ is run by Playwright, not Vitest
  },
})
