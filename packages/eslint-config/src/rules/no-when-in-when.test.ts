import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import { noWhenInWhen } from './no-when-in-when.ts';

const whenInWhen = { messageId: 'whenInWhen' };
const describing = (title: string, body = '', describe = 'test.describe') =>
  `${describe}(${title}, () => {\n  ${body}\n});\n`;
const inner = describing("'when Start moves'");

new RuleTester({
  languageOptions: { parser: tseslint.parser },
}).run('no-when-in-when', noWhenInWhen, {
  valid: [
    { name: 'two side by side', code: inner + inner },
    { name: 'inside one outer describe', code: describing("'The Operator page'", inner) },
    { name: 'a describe inside a when', code: describing("'when it saves'", describing("'on a phone'")) },
    { name: 'a title that only starts like when', code: describing("'when it saves'", describing("'whenever'")) },
    { name: 'a title kept in a variable', code: describing("'when it saves'", describing('title')) },
    { name: 'another runner', code: describing("'when it saves'", describing("'when again'", '', 'describe')) },
    {
      name: 'settings for a when',
      code: describing("'when it saves'", "test.describe.configure({ mode: 'serial' });"),
    },
  ],
  invalid: [
    { name: 'a when in a when', code: describing("'when it saves'", inner), errors: [whenInWhen] },
    {
      name: 'serial blocks',
      code: describing(
        "'When the API is down'",
        describing("'when it returns'", '', 'test.describe.serial'),
        'test.describe.serial',
      ),
      errors: [whenInWhen],
    },
    {
      name: 'a template title',
      code: describing("'when it saves'", describing('`when ${device} is turned`')),
      errors: [whenInWhen],
    },
    {
      name: 'a describe in between',
      code: describing("'when it saves'", describing("'on a phone'", inner)),
      errors: [whenInWhen],
    },
    {
      name: 'three deep',
      code: describing("'when it saves'", describing("'when it fails'", inner)),
      errors: [whenInWhen, whenInWhen],
    },
  ],
});
