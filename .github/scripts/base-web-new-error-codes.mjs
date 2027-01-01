import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';

const ENUM = /export const apiErrorCodeSchema = z\.enum\(\[([\s\S]*?)\]\);/;
const CODE = /'(\w+)'/g;
const MESSAGES = 'const messageKeys = {\n';

function codesIn(file) {
  const source = existsSync(file) ? readFileSync(file, 'utf8') : '';
  const body = ENUM.exec(source)?.[1];
  return body === undefined ? null : new Set([...body.matchAll(CODE)].map(([, code]) => code));
}

const [baseCodes, prCodes, baseMessages] = process.argv.slice(2);
const base = codesIn(baseCodes);
const pr = codesIn(prCodes);

if (base && pr) {
  const added = [...pr].filter((code) => !base.has(code));
  if (added.length > 0) {
    const entries = added.map((code) => `  ${code}: 'errors.generic',\n`).join('');
    writeFileSync(
      baseMessages,
      readFileSync(baseMessages, 'utf8').replace(MESSAGES, () => `${MESSAGES}${entries}`),
    );
    process.stdout.write(`New error codes, which the base web app shows as its generic error: ${added.join(', ')}\n`);
  }
}
