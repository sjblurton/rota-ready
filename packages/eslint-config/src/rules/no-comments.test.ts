import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import { noComments } from './no-comments.ts';

const BANNED =
  'Code comments are banned (ADR-0011). Make the code say it with a name, a smaller function or a test; put the reason in the PR or docs/.';

new RuleTester({ languageOptions: { parser: tseslint.parser } }).run('no-comments', noComments, {
  valid: [
    { name: 'code with no comments', code: 'export const answer = 42;\n' },
    { name: 'a triple-slash reference directive', code: '/// <reference types="vite/client" />\nexport {};\n' },
    { name: 'a comment marker inside a string', code: "export const url = 'https://example.com/a';\n" },
  ],
  invalid: [
    {
      name: 'a line comment',
      code: 'export const answer = 42;\n// the answer\n',
      errors: [{ message: BANNED, line: 2, column: 1, endLine: 2, endColumn: 14 }],
    },
    {
      name: 'a block comment',
      code: '/* the answer */\nexport const answer = 42;\n',
      errors: [{ message: BANNED, line: 1 }],
    },
    {
      name: 'a JSDoc comment',
      code: '/**\n * The answer.\n */\nexport const answer = 42;\n',
      errors: [{ message: BANNED, line: 1, endLine: 3 }],
    },
    {
      name: 'an eslint-disable directive',
      code: '// eslint-disable-next-line\nexport const answer = 42;\n',
      errors: [{ message: BANNED, line: 1 }],
    },
    {
      name: 'a triple-slash line that is not a reference directive',
      code: '/// the answer\nexport const answer = 42;\n',
      errors: [{ message: BANNED, line: 1 }],
    },
    {
      name: 'two comments',
      code: '// one\nexport const answer = 42; // two\n',
      errors: [
        { message: BANNED, line: 1 },
        { message: BANNED, line: 2 },
      ],
    },
  ],
});
