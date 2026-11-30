import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

// Integration tests run the app's plain Supabase functions against the local stack (npm run db:start first).
// URLs and keys come from `supabase status` (local demo keys only), unless already set in the environment.
const repoRoot = fileURLToPath(new URL('../..', import.meta.url));

function localStackEnv(): Record<string, string> {
  if (
    process.env.SUPABASE_URL &&
    process.env.SUPABASE_PUBLISHABLE_KEY &&
    process.env.SUPABASE_SECRET_KEY
  ) {
    return {};
  }
  const output = execSync('npx supabase status -o env', { cwd: repoRoot, encoding: 'utf8' });
  const values = new Map(
    output
      .split(/\r?\n/)
      .map((line) => /^([A-Z_]+)="?([^"]*)"?$/.exec(line.trim()))
      .filter((match) => match !== null)
      .map((match) => [match[1], match[2]] as const),
  );
  const pick = (name: string): string => {
    const value = values.get(name);
    if (!value) throw new Error(`supabase status has no ${name}: is the local stack running?`);
    return value;
  };
  return {
    SUPABASE_URL: pick('API_URL'),
    SUPABASE_PUBLISHABLE_KEY: pick('PUBLISHABLE_KEY'),
    SUPABASE_SECRET_KEY: pick('SECRET_KEY'),
  };
}

export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    name: 'mobile-integration',
    root: fileURLToPath(new URL('.', import.meta.url)),
    include: ['src/**/*.integration.test.ts'],
    environment: 'node',
    env: localStackEnv(),
    testTimeout: 20_000,
  },
});
