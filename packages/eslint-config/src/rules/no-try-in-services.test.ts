import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import { noTryInServices } from './no-try-in-services.ts';

const CODE_WITH_TRY = `export async function save(write: () => Promise<void>) {
  try {
    await write();
  } catch {
    return false;
  }
  return true;
}
`;

new RuleTester({ languageOptions: { parser: tseslint.parser } }).run('no-try-in-services', noTryInServices, {
  valid: [
    {
      name: 'a service that locks, checks, then writes',
      code: 'export async function save(write: () => Promise<void>) {\n  await write();\n}\n',
    },
  ],
  invalid: [
    {
      name: 'a service with a try statement',
      code: CODE_WITH_TRY,
      errors: [
        {
          line: 2,
          message:
            "Services don't catch: lock, check, then write, and let outside calls report their own failure (ADR-0010).",
        },
      ],
    },
  ],
});
