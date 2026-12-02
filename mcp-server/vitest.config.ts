import { defineConfig } from 'vitest/config';

export default defineConfig({
  server: {
    host: '127.0.0.1',
  },
  test: {
    globals: true,
    testTimeout: 10000,
    // Node 26 prints an ExperimentalWarning when `localStorage` is touched without --localstorage-file.
    execArgv: ['--no-experimental-webstorage'],
    setupFiles: ['./tests/gui/setup-gui-globals.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**', 'gui/**'],
      // Browser scripts run in the page, not under Vitest, so they only show as 0% noise.
      exclude: ['gui/public/**'],
    },
  },
});
