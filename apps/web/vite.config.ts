import { execSync } from 'node:child_process';
import { fileURLToPath, URL } from 'node:url';
import babel from '@rolldown/plugin-babel';
import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import { testConfig } from '@rota-ready/vitest-config';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import { staffAppWorker } from './service-worker/staff-app-worker-plugin.ts';

const envDirectory = fileURLToPath(new URL('../..', import.meta.url));

function appVersion() {
  const fromBuild = process.env.RENDER_GIT_COMMIT ?? process.env.GITHUB_SHA;
  if (fromBuild) {
    return fromBuild.slice(0, 7);
  }
  try {
    return execSync('git rev-parse --short=7 HEAD', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return 'unknown';
  }
}

export default defineConfig(({ mode }) => ({
  envDir: envDirectory,
  build: { sourcemap: true },
  define: { __APP_VERSION__: JSON.stringify(appVersion()) },
  plugins: [
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    tailwindcss(),
    staffAppWorker({ isRemoved: loadEnv(mode, envDirectory, '').STAFF_APP_WORKER === 'remove' }),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('src', import.meta.url)) },
  },
  test: testConfig({
    include: ['src/**/*.{ts,tsx}'],
    exclude: ['src/**/*.test.{ts,tsx}', 'src/**/*.d.ts', 'src/routeTree.gen.ts', 'src/shadcn/**'],
  }),
  server: {
    warmup: { clientFiles: ['./src/main.tsx', './src/routes/**/*.tsx', './src/features/**/*.tsx'] },
    proxy: {
      '/api': loadEnv(mode, envDirectory, '').API_PROXY_TARGET || 'http://localhost:3000',
    },
  },
}));
