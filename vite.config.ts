import { defineConfig } from 'vitest/config';

export default defineConfig({
  build: { target: 'es2022', sourcemap: false },
  test: {
    include: ['tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/domain/**', 'src/data/**'],
      exclude: ['src/domain/types.ts'],
      thresholds: { lines: 95, functions: 95, branches: 80, statements: 95 },
    },
  },
});
