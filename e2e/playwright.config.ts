import { defineConfig, devices } from '@playwright/test'

/**
 * E2E-тесты гоняются на настоящем приложении: Playwright сам
 * поднимает собранный backend (dist) и frontend (vite preview),
 * без подмены ответов API.
 *
 * Перед запуском нужна сборка: `mise run build`.
 */
export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list'], ['html', { outputDir: 'playwright-report', open: 'never' }]],
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'on',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      command: 'node ../backend/dist/server.js',
      url: 'http://localhost:3000/api/health',
      reuseExistingServer: true,
      env: { PORT: '3000' },
    },
    {
      command: 'npm --prefix ../frontend run preview -- --port 4173 --strictPort',
      url: 'http://localhost:4173',
      reuseExistingServer: true,
    },
  ],
})
