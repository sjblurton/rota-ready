import { readFileSync } from 'node:fs';
import process from 'node:process';

const DOCS =
  'https://github.com/sjblurton/rota-ready/blob/main/docs/adr/0006-hosting-on-render-with-migrations-from-github-actions.md#api-changes-are-checked-against-the-running-web-app';
const ERROR_LINE = /^(.+?)\((\d+),\d+\): error TS\d+: (.*)$/;

const baseRef = process.argv[2];
const errors = readFileSync(0, 'utf8')
  .split('\n')
  .map((line) => ERROR_LINE.exec(line))
  .filter((match) => match !== null)
  .map(([, file, line, message]) => `  apps/web/${file}:${line} ${message}`);

if (errors.length > 0) {
  const lines = [
    `${baseRef}'s web app no longer type-checks against this PR's packages/shared:`,
    ...errors,
    `That web app is still running in production while this PR deploys. Keep the old field or endpoint, add the new one beside it, and remove the old one in a follow-up PR once this one is live. Steps: ${DOCS}`,
  ];
  process.stdout.write(`${lines.join('\n')}\n`);
}
