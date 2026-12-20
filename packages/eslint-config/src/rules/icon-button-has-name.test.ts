import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import { iconButtonHasName } from './icon-button-has-name.ts';

const ADD_A_LABEL =
  'A screen reader announces a button with only an icon as just "button". Say what it does with an aria-label through t().';
const lucideTrash = "import { Trash2 } from 'lucide-react';";

function componentWith(element: string, imports = lucideTrash) {
  return `${imports}
export function Remove({ isOpen, t, ...props }) {
  return (
    ${element}
  );
}
`;
}

new RuleTester({
  languageOptions: { parser: tseslint.parser, parserOptions: { ecmaFeatures: { jsx: true } } },
}).run('icon-button-has-name', iconButtonHasName, {
  valid: [
    ['a button with an aria-label', "<Button aria-label={t('staff.remove')}><Trash2 aria-hidden /></Button>"],
    ['a button with an aria-labelledby', '<button aria-labelledby="heading"><Trash2 aria-hidden /></button>'],
    ['a button with spread props', '<Button {...props}><Trash2 aria-hidden /></Button>'],
    ['text beside the icon', '<Button><Trash2 aria-hidden /> Remove</Button>'],
    ['translated text beside the icon', "<Button><Trash2 aria-hidden />{t('staff.remove')}</Button>"],
    ['hidden text', '<Button><Trash2 aria-hidden /><span className="sr-only">Remove</span></Button>'],
    ['another component beside the icon', '<Button><Trash2 aria-hidden /><StaffName /></Button>'],
    ['text in one branch of a condition', "<Button>{isOpen ? <Trash2 /> : t('staff.remove')}</Button>"],
    ['an empty button, which jsx-a11y-x reports', '<Button />'],
    ['an icon outside a button', '<span><Trash2 aria-hidden /></span>'],
    [
      'our own component with the name of an icon',
      '<Button><Trash2 /></Button>',
      "import { Trash2 } from '@/components/trash/trash';",
    ],
  ].map(([name = '', element = '', imports]) => ({
    name,
    filename: 'remove.tsx',
    code: componentWith(element, imports),
  })),
  invalid: [
    ['an icon in a Button', '<Button><Trash2 aria-hidden /></Button>'],
    ['an icon in a button', '<button type="button"><Trash2 aria-hidden /></button>'],
    ['two icons', '<Button><Trash2 /><Trash2 /></Button>'],
    ['an icon with only a space beside it', "<Button><Trash2 />{' '}</Button>"],
    ['an icon in each branch of a condition', '<Button>{isOpen ? <Trash2 /> : <Trash2 />}</Button>'],
    ['an icon shown on a condition', '<Button>{isOpen && <Trash2 />}</Button>'],
    ['an icon in a fragment', '<Button><><Trash2 /></></Button>'],
    ['an icon renamed on import', '<Button><Bin /></Button>', "import { Trash2 as Bin } from 'lucide-react';"],
    ['an icon from a namespace', '<Button><Icons.Trash2 /></Button>', "import * as Icons from 'lucide-react';"],
  ].map(([name = '', element = '', imports]) => ({
    name,
    filename: 'remove.tsx',
    code: componentWith(element, imports),
    errors: [{ message: ADD_A_LABEL, line: 4 }],
  })),
});
