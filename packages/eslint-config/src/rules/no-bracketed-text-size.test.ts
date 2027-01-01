import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import { noBracketedTextSize } from './no-bracketed-text-size.ts';

const USE_A_NAMED_SIZE =
  'sets a text size in brackets. Use the nearest named size: text-xs (12 px), text-sm (14), text-base (16), text-lg (18), text-xl (20), text-2xl (24) or larger (docs/building-ui/looks.md, Text size and sizes).';

function classNameOf(value: string) {
  return `export const Name = () => <p className=${value} />;\n`;
}

new RuleTester({
  languageOptions: { parser: tseslint.parser, parserOptions: { ecmaFeatures: { jsx: true } } },
}).run('no-bracketed-text-size', noBracketedTextSize, {
  valid: [
    { name: 'a named size', code: classNameOf('"text-sm min-[390px]:text-base"') },
    { name: 'a bracketed colour', code: classNameOf('"text-[color:var(--shift)] text-[#123456]"') },
    { name: 'a named colour', code: classNameOf('"text-muted-foreground"') },
    { name: 'a colour from a variable', code: classNameOf('"text-[var(--shift)] text-[oklch(0.5_0.1_172)]"') },
    { name: 'a size taken from the parent', code: classNameOf('"text-[length:inherit]"') },
    { name: 'a bracketed width', code: classNameOf('"w-[13px] min-[390px]:flex"') },
  ],
  invalid: (
    [
      ['a className string', classNameOf('"font-bold text-[13px]"'), 'text-[13px]'],
      ['a size with a variant', classNameOf('"sm:text-[13px]"'), 'text-[13px]'],
      ['a size with a selector variant', classNameOf('"[&>button]:text-[0.9rem]"'), 'text-[0.9rem]'],
      ['a size with no leading zero', classNameOf('"text-[.9rem]/5"'), 'text-[.9rem]'],
      ['a size marked important', classNameOf('"!text-[13px]"'), 'text-[13px]'],
      ['a size marked as a length', classNameOf('"text-[length:var(--small)]"'), 'text-[length:var(--small)]'],
      ['a worked-out size', classNameOf('"text-[clamp(1rem,4vw,2rem)]"'), 'text-[clamp(1rem,4vw,2rem)]'],
      ['the font-size property', classNameOf('"[font-size:13px]"'), '[font-size:13px]'],
      ['a template string', classNameOf('{`text-[13px] ${weight}`}'), 'text-[13px]'],
      ['an object of classes', "const looks = { small: 'text-[13px]' };\n", 'text-[13px]'],
      ['a constant', "const small = 'text-[13px]';\n", 'text-[13px]'],
      ['a cn call', "cn('flex', isSmall && 'text-[13px]');\n", 'text-[13px]'],
      ['a cva call', "cva('flex', { variants: { small: { true: 'text-[13px]' } } });\n", 'text-[13px]'],
    ] as const
  ).map(([name, code, found]) => ({
    name,
    code,
    errors: [{ message: `'${found}' ${USE_A_NAMED_SIZE}` }],
  })),
});
