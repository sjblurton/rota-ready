import type { TSESTree } from '@typescript-eslint/utils';
import type { Rule } from 'eslint';
import { classStringListeners } from './class-strings.ts';

const bracketedPixelSize = /(?:^|[\s:!])(-?(?!text-\[)[a-z][a-z0-9-]*)-\[(-?\d*\.?\d+)px\](?![\w/-]*:)/;

const countedInPixels = /^-?(?:border|outline|ring|stroke|divide|decoration|underline-offset)(?:-|$)/;

const radiusNames = [
  { upToPixels: 7, name: 'sm' },
  { upToPixels: 9, name: 'md' },
  { upToPixels: 12, name: 'lg' },
  { upToPixels: 16, name: 'xl' },
  { upToPixels: 20, name: '2xl' },
  { upToPixels: 24, name: '3xl' },
];

type BracketedSize = { utility: string; pixels: number };

function nearestRadius({ utility, pixels }: BracketedSize) {
  const radius = radiusNames.find(({ upToPixels }) => pixels <= upToPixels);
  return `${utility}-${radius?.name ?? '4xl'}`;
}

function nearestStep({ utility, pixels }: BracketedSize) {
  const size = Math.abs(pixels);
  const step = size <= 1 ? 'px' : String(Math.round(size / 2) / 2);
  const sign = pixels < 0 ? '-' : '';
  return `${sign}${utility}-${step}`;
}

function nearestNormalSize(size: BracketedSize) {
  if (size.utility.startsWith('rounded')) {
    return nearestRadius(size);
  }
  if (countedInPixels.test(size.utility)) {
    return `${size.utility}-${Math.max(1, Math.floor(size.pixels))}`;
  }
  return nearestStep(size);
}

export const noBracketedPixelSize: Rule.RuleModule = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      bracketedSize:
        "'{{found}}' sets a pixel size in brackets. Use the nearest normal size, {{normal}} (docs/building-ui/looks.md, Text size and sizes).",
    },
  },
  create(context) {
    function check({ loc }: TSESTree.Node, text: string) {
      const [, utility, pixels] = bracketedPixelSize.exec(text) ?? [];
      if (!utility || !pixels) {
        return;
      }
      const normal = nearestNormalSize({ utility, pixels: Number(pixels) });
      context.report({ loc, messageId: 'bracketedSize', data: { found: `${utility}-[${pixels}px]`, normal } });
    }
    return classStringListeners(check);
  },
};
