import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Forward API calls to the Flask dev server (backend/, `flask run`).
    proxy: {
      '/api': 'http://localhost:5000',
    },
  },
})
