import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import { noBrickClassName } from './no-brick-class-name.ts';

function featureUsing(path: string, element: string) {
  return `import { Brick } from '${path}';

export const Panel = () => <${element} />;
`;
}

new RuleTester({ languageOptions: { parser: tseslint.parser } }).run('no-brick-class-name', noBrickClassName, {
  valid: [
    {
      name: 'a brick with a named prop',
      filename: 'panel.tsx',
      code: featureUsing('@/components/dialog-footer/dialog-footer', 'Brick layout="columns"'),
    },
    {
      name: 'a className on an element that is not a brick',
      filename: 'panel.tsx',
      code: featureUsing('@/components/dialog-footer/dialog-footer', 'div className="mr-auto"'),
    },
    {
      name: 'a className on a component of another family',
      filename: 'panel.tsx',
      code: featureUsing('@/components/date-picker/date-picker', 'Brick className="w-full"'),
    },
    {
      name: 'a className on the confirm dialog, which is not a brick',
      filename: 'panel.tsx',
      code: featureUsing('@/components/confirm-dialog/confirm-dialog', 'Brick className="w-full"'),
    },
  ],
  invalid: (
    [
      ['the Accordion brick', '@/components/accordion/accordion'],
      ['an Accordion part brick', '@/components/accordion-content/accordion-content'],
      ['the Card brick', '@/components/card/card'],
      ['a Card part brick', '@/components/card-content/card-content'],
      ['a dialog brick', '@/components/dialog-footer/dialog-footer'],
      ['the Dialog brick', '@/components/dialog/dialog'],
      ['a sheet brick', '@/components/sheet-header/sheet-header'],
      ['a side sheet brick', '@/components/side-sheet-footer/side-sheet-footer'],
      ['the Item brick', '@/components/item/item'],
      ['an Item part brick', '@/components/item-title/item-title'],
      ['the Input brick', '@/components/input/input'],
      ['the Textarea brick', '@/components/textarea/textarea'],
      ['the NativeSelect brick', '@/components/native-select/native-select'],
    ] as const
  ).map(([name, path]) => ({
    name: `a className on ${name}`,
    filename: 'panel.tsx',
    code: featureUsing(path, 'Brick className="mt-4"'),
    errors: [{ messageId: 'brickClassName', line: 3 }],
  })),
});
