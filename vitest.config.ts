import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    include: ['scripts/tests/**/*.test.{js,ts}'],
    environment: 'node',
    // Several test files build, clear or read the real dist/ directory
    // (build-skills, publish-skills, cli-sync-personas); parallel files race on it.
    fileParallelism: false,
  },
});
