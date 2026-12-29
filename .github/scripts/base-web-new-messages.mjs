import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';

const OBJECT = /export const validationMessage = \{([\s\S]*?)\} as const;/;
const ENTRY = /\b(\w+):\s*'validation\.(\w+)'/g;

function messagesIn(file) {
  const source = existsSync(file) ? readFileSync(file, 'utf8') : '';
  const body = OBJECT.exec(source)?.[1];
  return body === undefined ? null : new Map([...body.matchAll(ENTRY)].map(([, name, key]) => [name, key]));
}

const [baseValidation, prValidation, baseLocale] = process.argv.slice(2);
const base = messagesIn(baseValidation);
const pr = messagesIn(prValidation);

if (base && pr) {
  const locale = JSON.parse(readFileSync(baseLocale, 'utf8'));
  const added = [...pr].filter(([name, key]) => !base.has(name) && !Object.hasOwn(locale.validation, key));
  for (const [, key] of added) {
    locale.validation[key] = key;
    process.stdout.write(`New validation message, so the base web app gets a placeholder text: validation.${key}\n`);
  }
  if (added.length > 0) {
    writeFileSync(baseLocale, `${JSON.stringify(locale, null, 2)}\n`);
  }
}
