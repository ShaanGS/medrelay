import { resolve } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': resolve(import.meta.dirname, 'src') } },
  build: {
    target: 'es2022',
    sourcemap: false,
    // Two pages: the landing page at / and the product dashboard at /app/.
    rollupOptions: {
      input: {
        landing: resolve(import.meta.dirname, 'index.html'),
        app: resolve(import.meta.dirname, 'app/index.html'),
      },
      // Framework code changes rarely, so it gets its own long-cached chunks.
      output: {
        manualChunks(id: string): string | undefined {
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react';
          if (/node_modules\/(@radix-ui|radix-ui)\//.test(id)) return 'radix';
          return undefined;
        },
      },
    },
  },
  test: {
    include: ['tests/**/*.test.{ts,tsx}'],
    setupFiles: ['tests/setup.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      // Vendored shadcn primitives, entry points and type-only files carry no logic of ours.
      exclude: ['src/domain/types.ts', 'src/components/ui/**', 'src/**/main.tsx'],
      thresholds: { lines: 95, functions: 95, branches: 85, statements: 95 },
    },
  },
});
