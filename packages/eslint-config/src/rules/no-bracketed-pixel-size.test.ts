import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import { noBracketedPixelSize } from './no-bracketed-pixel-size.ts';

function classNameOf(value: string) {
  return `export const Name = () => <p className=${value} />;\n`;
}

new RuleTester({
  languageOptions: { parser: tseslint.parser, parserOptions: { ecmaFeatures: { jsx: true } } },
}).run('no-bracketed-pixel-size', noBracketedPixelSize, {
  valid: [
    { name: 'normal sizes', code: classNameOf('"h-12.5 w-11 gap-px border-x-2 rounded-xl"') },
    { name: 'a sum that needs the screen', code: classNameOf('"w-[min(340px,calc(100vw-32px))]"') },
    { name: 'a safe area sum', code: classNameOf('"pb-[max(16px,env(safe-area-inset-bottom))]"') },
    { name: 'a breakpoint', code: classNameOf('"min-[390px]:flex @max-[200px]/bar:hidden"') },
    { name: 'a bracketed colour', code: classNameOf('"bg-[#123456] w-[var(--side)]"') },
    { name: 'a text size, which has its own rule', code: classNameOf('"text-[13px]"') },
  ],
  invalid: (
    [
      ['a height', classNameOf('"font-bold h-[50px]"'), 'h-[50px]', 'h-12.5'],
      ['a width', classNameOf('"w-[44px]"'), 'w-[44px]', 'w-11'],
      ['a size with variants', classNameOf('"max-lg:[&>button]:min-h-[50px]"'), 'min-h-[50px]', 'min-h-12.5'],
      ['a size marked important', classNameOf('"!p-[20px]"'), 'p-[20px]', 'p-5'],
      ['a gap between two steps', classNameOf('"gap-[3px]"'), 'gap-[3px]', 'gap-1'],
      ['a hairline of space', classNameOf('"px-[1px]"'), 'px-[1px]', 'px-px'],
      ['a negative margin', classNameOf('"mt-[-6px]"'), 'mt-[-6px]', '-mt-1.5'],
      ['a border width', classNameOf('"border-x-[1.5px]"'), 'border-x-[1.5px]', 'border-x-1'],
      ['a rounded corner', classNameOf('"max-lg:rounded-[10px]"'), 'rounded-[10px]', 'rounded-lg'],
      ['a corner between two radii', classNameOf('"rounded-t-[13px]"'), 'rounded-t-[13px]', 'rounded-t-xl'],
      ['a template string', classNameOf('{`h-[50px] ${weight}`}'), 'h-[50px]', 'h-12.5'],
      ['a constant', "const tall = 'h-[50px]';\n", 'h-[50px]', 'h-12.5'],
    ] as const
  ).map(([name, code, found, normal]) => ({
    name,
    code,
    errors: [
      {
        message: `'${found}' sets a pixel size in brackets. Use the nearest normal size, ${normal} (docs/building-ui/looks.md, Text size and sizes).`,
      },
    ],
  })),
});
