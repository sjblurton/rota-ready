import { fileURLToPath, URL } from 'node:url';
import babel from '@rolldown/plugin-babel';
import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { configDefaults, defineConfig } from 'vitest/config';

const envDir = fileURLToPath(new URL('../..', import.meta.url));

export default defineConfig(({ mode }) => ({
  envDir,
  plugins: [
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    tailwindcss(),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    reporters: [...configDefaults.reporters, 'json'],
    outputFile: { json: 'test-report.json' },
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.test.{ts,tsx}',
        'src/**/*.d.ts',
        'src/routeTree.gen.ts',
        'src/components/ui/**',
      ],
      reporter: ['text-summary', 'json-summary'],
    },
  },
  server: {
    warmup: { clientFiles: ['./src/main.tsx', './src/routes/**/*.tsx', './src/features/**/*.tsx'] },
    proxy: {
      '/api':
        loadEnv(mode, envDir, '').API_PROXY_TARGET || 'http://localhost:3000',
    },
  },
}));
