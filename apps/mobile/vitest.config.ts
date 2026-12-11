import { fileURLToPath } from 'node:url';

import { defineProject } from 'vitest/config';

// Unit tests for plain TS logic only (no React Native runtime in Vitest).
export default defineProject({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    name: 'mobile',
    include: ['src/**/*.test.ts', 'plugins/**/*.test.ts'],
    // Integration tests need the local Supabase stack: npm run test:integration (vitest.integration.config.ts).
    exclude: ['src/**/*.integration.test.ts'],
    environment: 'node',
  },
});
