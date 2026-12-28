import { createHash } from 'node:crypto';
import { defineConfig } from '@playwright/test';

const checkout = createHash('sha256').update(process.cwd()).digest().readUInt16BE();
const port = Number(process.env.E2E_PORT) || 20000 + (checkout % 10000);
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  forbidOnly: !!process.env.CI,
  use: {
    baseURL,
    channel: 'chrome',
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `vite build --mode e2e --outDir dist-e2e && vite preview --outDir dist-e2e --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: false,
  },
});
