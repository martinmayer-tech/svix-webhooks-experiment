import { defineConfig, devices } from '@playwright/test';

// The browser finds each host name at the stand-in for the load balancer, whose certificate is made for the run.
const BALANCER = '10.0.0.10';
// The browser gets a short list of variables, so no proxy setting, AWS value, or token of the runner reaches it.
const env = Object.fromEntries(['PATH', 'HOME', 'TMPDIR', 'LANG', 'TZ'].flatMap((name) => (process.env[name] ? [[name, process.env[name]]] : [])));

export default defineConfig({
  testDir: './tests/system',
  testMatch: '**/*.spec.ts',
  workers: 1,
  retries: 0,
  timeout: 180_000,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    trace: 'off',
    ignoreHTTPSErrors: true,
    launchOptions: { env, args: [`--host-resolver-rules=MAP *.hooks.example.com ${BALANCER}`] },
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
});
