import { defineConfig, devices } from '@playwright/test';

/** E2E-Tests laufen gegen den Produktions-Build (vite preview), damit Service Worker und Offline-Modus echt getestet werden. */
// Optional: vorhandenen Chromium verwenden (z. B. PW_CHROMIUM=/opt/pw-browsers/chromium)
const executablePath = process.env.PW_CHROMIUM || undefined;
const gl = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: 'http://localhost:4173/',
    locale: 'de-DE',
    trace: 'off',
  },
  projects: [
    {
      name: 'tablet',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1180, height: 820 }, hasTouch: true, launchOptions: { executablePath, args: gl } },
    },
    {
      name: 'phone',
      use: { ...devices['Pixel 7'], launchOptions: { executablePath, args: gl } },
      testMatch: /smoke\.spec\.ts/,
    },
  ],
  webServer: {
    command: 'npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173/',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
