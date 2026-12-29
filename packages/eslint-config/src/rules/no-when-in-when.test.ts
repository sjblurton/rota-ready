import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import { noWhenInWhen } from './no-when-in-when.ts';

const whenInWhen = { messageId: 'whenInWhen' };
type Describing = { title: string; body?: string; describe?: string };
const describing = ({ title, body = '', describe = 'test.describe' }: Describing) =>
  `${describe}(${title}, () => {\n  ${body}\n});\n`;
const inner = describing({ title: "'when Start moves'" });

new RuleTester({
  languageOptions: { parser: tseslint.parser },
}).run('no-when-in-when', noWhenInWhen, {
  valid: [
    { name: 'two side by side', code: inner + inner },
    { name: 'inside one outer describe', code: describing({ title: "'The Operator page'", body: inner }) },
    {
      name: 'a describe inside a when',
      code: describing({ title: "'when it saves'", body: describing({ title: "'on a phone'" }) }),
    },
    {
      name: 'a title that only starts like when',
      code: describing({ title: "'when it saves'", body: describing({ title: "'whenever'" }) }),
    },
    {
      name: 'a title kept in a variable',
      code: describing({ title: "'when it saves'", body: describing({ title: 'title' }) }),
    },
    {
      name: 'another runner',
      code: describing({ title: "'when it saves'", body: describing({ title: "'when again'", describe: 'describe' }) }),
    },
    {
      name: 'settings for a when',
      code: describing({ title: "'when it saves'", body: "test.describe.configure({ mode: 'serial' });" }),
    },
  ],
  invalid: [
    { name: 'a when in a when', code: describing({ title: "'when it saves'", body: inner }), errors: [whenInWhen] },
    {
      name: 'serial blocks',
      code: describing({
        title: "'When the API is down'",
        body: describing({ title: "'when it returns'", describe: 'test.describe.serial' }),
        describe: 'test.describe.serial',
      }),
      errors: [whenInWhen],
    },
    {
      name: 'a template title',
      code: describing({ title: "'when it saves'", body: describing({ title: '`when ${device} is turned`' }) }),
      errors: [whenInWhen],
    },
    {
      name: 'a describe in between',
      code: describing({ title: "'when it saves'", body: describing({ title: "'on a phone'", body: inner }) }),
      errors: [whenInWhen],
    },
    {
      name: 'three deep',
      code: describing({ title: "'when it saves'", body: describing({ title: "'when it fails'", body: inner }) }),
      errors: [whenInWhen, whenInWhen],
    },
  ],
});
