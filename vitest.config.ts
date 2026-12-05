import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Real child/browser/HTTP fixtures share finite host resources. Serialize files
    // across operating systems; individual protocol/debounce deadlines stay explicit.
    fileParallelism: false,
    testTimeout: 15000,
    hookTimeout: 30000,
  },
});
