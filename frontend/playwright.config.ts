import { defineConfig } from '@playwright/test'

// 4317은 OTLP 수집기의 표준 포트이기도 하다 - 겹치면 E2E_PORT로 바꾼다 / 4317 is also the standard OTLP collector port; set E2E_PORT when it is taken
const PORT = Number(process.env.E2E_PORT ?? 4317)

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  workers: 2,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    viewport: { width: 1440, height: 1000 },
    timezoneId: 'America/New_York',
    // API fixtures must reach the route handler, independent of a previously installed worker.
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: `npm run build && npm run preview -- --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `http://127.0.0.1:${PORT}`,
    // Other projects may use Vite's default port; never silently test a different app.
    reuseExistingServer: false,
    stdout: 'pipe',
    stderr: 'pipe',
    timeout: 60_000,
  },
})
