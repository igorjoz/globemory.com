import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'
const installed = process.env.CHROMIUM_PATH
export default defineConfig({
  testDir: 'e2e',
  timeout: 120000,
  workers: 1,
  expect: { timeout: 20000 },
  use: {
    locale: 'en-GB',
    actionTimeout: 12000,
    viewport: { width: 1070, height: 740 },
    baseURL: 'http://127.0.0.1:4173',
    launchOptions: {
      executablePath: installed && existsSync(installed) ? installed : undefined,
      args: ['--enable-unsafe-swiftshader'],
    },
  },
  webServer: [
    { command: 'npm run e2e:api', url: 'http://127.0.0.1:3102/api/health' },
    {
      command: 'npm run preview -- --bypass-lock --host 127.0.0.1',
      url: 'http://127.0.0.1:4173',
      reuseExistingServer: false,
    },
  ],
})
