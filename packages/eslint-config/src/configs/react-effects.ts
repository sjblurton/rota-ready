import { defineConfig } from 'eslint/config';
import reactYouMightNotNeedAnEffect from 'eslint-plugin-react-you-might-not-need-an-effect';
import { shadcnFiles } from './shadcn-files.ts';

export const reactEffectsRules = defineConfig([
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    ignores: [shadcnFiles],
    extends: [reactYouMightNotNeedAnEffect.configs.strict],
  },
]);
