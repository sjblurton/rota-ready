import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import { oneClassCondition } from './one-class-condition.ts';

const element = (className: string) => `export const Panel = () => <div className={${className}} />;\n`;

new RuleTester({
  languageOptions: { parser: tseslint.parser, parserOptions: { ecmaFeatures: { jsx: true } } },
}).run('one-class-condition', oneClassCondition, {
  valid: [
    ['a plain string', `'flex gap-2'`],
    ['a className passed through', 'className'],
    ['one either/or', `isPhone ? 'h-11' : 'h-8'`],
    ['one optional class beside a className passed through', `cn('flex', isClosed && 'day-closed', className)`],
    ['one either/or on a template literal', `\`flex \${isPhone ? 'h-11' : 'h-8'}\``],
    ['one fallback', `className ?? 'flex'`],
    ['a cva call with several facts', `cn(box({ closed, drafted: status === 'draft', warning: a && b }))`],
    ['a cva call beside one optional class', `cn(box({ closed, drafted }), isToday && 'border-x-2')`],
    ['a look up by state', 'looks[state]'],
    ['one either/or between a string and a cva call', `cn('p-0', details ? 'w-full' : link({ onPhone, removed }))`],
  ].map(([name = '', className = '']) => ({ name, filename: 'panel.tsx', code: element(className) })),
  invalid: [
    ...(
      [
        ['two optional classes', `cn(isPhone && 'min-h-11', isRemoved && 'line-through')`],
        ['two conditions on one class', `cn(!details && isRemoved && 'line-through')`],
        ['an either/or in an either/or', `isClosed ? 'a' : isPast ? 'b' : 'c'`],
        ['an either/or that asks two things', `isPhone && isRemoved ? 'a' : 'b'`],
        ['an either/or beside an optional class', `cn(isPhone ? 'a' : 'b', isRemoved && 'c')`],
        ['two either/ors in a template literal', `\`\${isPhone ? 'a' : 'b'} \${isPast ? 'c' : 'd'}\``],
        ['two either/ors added together', `(isPhone ? 'a' : 'b') + (isPast ? ' c' : '')`],
        ['two keys of a class object', `cn({ 'min-h-11': isPhone, 'line-through': isRemoved })`],
        ['two conditions in a joined array', `[isPhone && 'a', isPast && 'b'].filter(Boolean).join(' ')`],
        ['two conditions in a nested cn', `cn(isPhone && cn('a', isPast && 'b'))`],
      ] as const
    ).map(([name, className]) => ({
      name,
      filename: 'panel.tsx',
      code: element(className),
      errors: [{ messageId: 'secondCondition' }],
    })),
    {
      name: 'two conditions in a cn outside a className',
      filename: 'box.ts',
      code: `export const box = (a: boolean, b: boolean) => cn(a && 'x', b && 'y');\n`,
      errors: [{ messageId: 'secondCondition' }],
    },
  ],
});
