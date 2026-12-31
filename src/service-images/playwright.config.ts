import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/system',
  globalSetup: './tests/system/build-images.ts',
  testMatch: '**/*.spec.ts',
  workers: 1,
  retries: 0,
  timeout: 60_000,
  reporter: 'list',
});
