import { readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const DOCS =
  'https://github.com/sjblurton/rota-ready/blob/main/docs/adr/0006-hosting-on-render-with-migrations-from-github-actions.md#api-changes-are-checked-against-the-running-web-app';
const ERROR_LINE = /^(.+?)\((\d+),\d+\): error TS\d+: (.*)$/;

const WEB = 'apps/web/';

const baseRef = process.argv[2];
const errors = readFileSync(0, 'utf8')
  .split('\n')
  .map((line) => ERROR_LINE.exec(line))
  .filter((match) => match !== null)
  .map(([, file, line, message]) => ({ path: path.posix.join('apps/web', file), line, message }));

function describeError({ path: file, line, message }) {
  return `  ${file}:${line} ${message}`;
}

const inWebApp = errors.filter(({ path: file }) => file.startsWith(WEB));
const elsewhere = errors.filter(({ path: file }) => !file.startsWith(WEB));
const lines = [];

if (inWebApp.length > 0) {
  lines.push(
    `${baseRef}'s web app no longer type-checks against this PR's packages/shared:`,
    ...inWebApp.map(describeError),
  );
}

if (elsewhere.length > 0) {
  lines.push(
    "Warning: these errors aren't in the web app, so they don't mean an API change broke it:",
    ...elsewhere.map(describeError),
  );
}

if (inWebApp.length > 0) {
  lines.push(
    `That web app is still running in production while this PR deploys. Keep the old field or endpoint, add the new one beside it, and remove the old one in a follow-up PR once this one is live. Steps: ${DOCS}`,
  );
}

if (lines.length > 0) {
  process.stdout.write(`${lines.join('\n')}\n`);
}
process.exitCode = inWebApp.length > 0 ? 1 : 0;
