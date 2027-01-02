import { execSync } from 'node:child_process';
import { copyFileSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import babel from '@rolldown/plugin-babel';
import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import { testConfig } from '@rota-ready/vitest-config';
import { loadEnv, type Plugin } from 'vite';
import { configDefaults, defineConfig } from 'vitest/config';

const envDirectory = fileURLToPath(new URL('../..', import.meta.url));
const domTests = '**/*.dom.test.{ts,tsx}';
const socialPreviewName = 'social-preview.png';
const socialPreviewFile = new URL(`../../docs/images/${socialPreviewName}`, import.meta.url);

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

function socialPreview(): Plugin {
  return {
    name: 'social-preview',
    writeBundle({ dir: outputDirectory = 'dist' }) {
      copyFileSync(socialPreviewFile, path.resolve(outputDirectory, socialPreviewName));
    },
    configureServer(server) {
      server.middlewares.use(`/${socialPreviewName}`, (_request, response) => {
        response.setHeader('Content-Type', 'image/png');
        response.end(readFileSync(socialPreviewFile));
      });
    },
  };
}

export default defineConfig(({ mode }) => ({
  envDir: envDirectory,
  build: { sourcemap: true },
  define: { __APP_VERSION__: JSON.stringify(appVersion()) },
  plugins: [
    tanstackRouter({
      target: 'react',
      autoCodeSplitting: true,
      codeSplittingOptions: { defaultBehavior: [['component'], ['notFoundComponent']] },
    }),
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    tailwindcss(),
    socialPreview(),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('src', import.meta.url)) },
  },
  test: testConfig(
    {
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/**/*.d.ts', 'src/routeTree.gen.ts', 'src/shadcn/**'],
    },
    {
      projects: [
        { extends: true, test: { name: 'node', exclude: [...configDefaults.exclude, domTests] } },
        { extends: true, test: { name: 'dom', include: [domTests], environment: 'jsdom' } },
      ],
    },
  ),
  server: {
    warmup: { clientFiles: ['./src/main.tsx', './src/routes/**/*.tsx', './src/features/**/*.tsx'] },
    proxy: {
      '/api': loadEnv(mode, envDirectory, '').API_PROXY_TARGET || 'http://localhost:3000',
    },
  },
}));
