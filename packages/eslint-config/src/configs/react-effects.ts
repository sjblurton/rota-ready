import { defineConfig } from 'eslint/config';
import reactYouMightNotNeedAnEffect from 'eslint-plugin-react-you-might-not-need-an-effect';

export const reactEffectsRules = defineConfig([
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    extends: [reactYouMightNotNeedAnEffect.configs.strict],
  },
]);
