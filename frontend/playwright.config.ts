import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

const backendDirectory = fileURLToPath(new URL('../backend', import.meta.url));
const python = fileURLToPath(new URL(process.platform === 'win32' ? '../backend/.venv/Scripts/python.exe' : '../backend/.venv/bin/python', import.meta.url));
process.env.GAMEVAULT_E2E_SCHEMA ??= `test_gamevault_${randomUUID().replaceAll('-', '')}`;

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 2,
  reporter: 'list',
  globalTeardown: './tests/global-teardown.ts',
  use: {
    baseURL: 'http://127.0.0.1:5174',
    browserName: 'chromium',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', testIgnore: ['**/personal.spec.ts', '**/character-ai.spec.ts', '**/admin.spec.ts', '**/password-reset.spec.ts'], use: { viewport: { width: 1440, height: 1080 } } },
    { name: 'tablet', testIgnore: ['**/personal.spec.ts', '**/character-ai.spec.ts', '**/admin.spec.ts', '**/password-reset.spec.ts'], use: { viewport: { width: 768, height: 1024 } } },
    { name: 'mobile', testIgnore: ['**/personal.spec.ts', '**/character-ai.spec.ts', '**/admin.spec.ts', '**/password-reset.spec.ts'], use: { viewport: { width: 390, height: 844 } } },
    { name: 'narrow', testIgnore: ['**/personal.spec.ts', '**/character-ai.spec.ts', '**/admin.spec.ts', '**/password-reset.spec.ts'], use: { viewport: { width: 320, height: 780 } } },
    // Ratings change public sort order; run mutations after the demo-catalog checks.
    { name: 'personal', testMatch: '**/personal.spec.ts', dependencies: ['desktop', 'tablet', 'mobile', 'narrow'] },
    { name: 'gemini', testMatch: '**/character-ai.spec.ts', dependencies: ['personal'] },
    { name: 'admin', testMatch: '**/admin.spec.ts', dependencies: ['gemini'] },
    { name: 'recovery', testMatch: '**/password-reset.spec.ts', dependencies: ['admin'] },
  ],
  webServer: [{
    command: `"${python}" -m app.e2e_server`,
    cwd: backendDirectory,
    url: 'http://127.0.0.1:8766/api/health',
    env: { GAMEVAULT_E2E_SCHEMA: process.env.GAMEVAULT_E2E_SCHEMA, AUTH_ALLOWED_ORIGINS: 'http://127.0.0.1:5174', GEMINI_API_KEY: '',
      PUBLIC_APP_URL: 'http://127.0.0.1:5174', MAIL_HOST: '127.0.0.1', MAIL_PORT: '1025', MAIL_SECURITY: 'none',
      MAIL_USERNAME: '', MAIL_PASSWORD: '', MAIL_FROM: 'noreply@gamevault.example.com' },
    reuseExistingServer: false,
  }, {
    command: 'npm run dev -- --host 127.0.0.1 --port 5174 --strictPort',
    url: 'http://127.0.0.1:5174',
    env: { GAMEVAULT_API_TARGET: 'http://127.0.0.1:8766' },
    reuseExistingServer: false,
  }],
});
