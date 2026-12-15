import os from 'node:os'
import path from 'node:path'
import { defineConfig, devices } from '@playwright/test'

// End-to-end tests: a real browser against the real Vite frontend, Flask API
// and SQLite database. Playwright starts both servers on their own ports with a
// throwaway database, so it never touches your dev servers or patients.sqlite.
const API_PORT = 5002
const WEB_PORT = 5174
const python =
  process.platform === 'win32'
    ? path.join('venv', 'Scripts', 'python.exe')
    : path.join('venv', 'bin', 'python')

export default defineConfig({
  testDir: './e2e',
  // One shared database, so tests run one at a time; each starts by clearing it.
  workers: 1,
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: `${python} -m flask --app api run --port ${API_PORT}`,
      cwd: '../backend',
      url: `http://localhost:${API_PORT}/api/health`,
      env: {
        FLASK_DATABASE: path.join(os.tmpdir(), 'provider-portal-e2e.sqlite'),
        FLASK_DEBUG: '0',
      },
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      // --bypass-lock: Vite 8 refuses a second dev server per project; this one
      // has its own port, so the tests can run while `npm run dev` is open.
      command: `npm run dev -- --port ${WEB_PORT} --strictPort --bypass-lock`,
      url: `http://localhost:${WEB_PORT}`,
      env: { API_PORT: String(API_PORT) },
      reuseExistingServer: false,
      timeout: 30_000,
    },
  ],
})
