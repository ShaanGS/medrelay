import { defineConfig } from 'vitest/config';

export default defineConfig({
  build: { target: 'es2022', sourcemap: false },
  test: {
    include: ['tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/domain/types.ts', 'src/vite-env.d.ts'],
      thresholds: { lines: 98, functions: 100, branches: 85, statements: 98 },
    },
  },
});
