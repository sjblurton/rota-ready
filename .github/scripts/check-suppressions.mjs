import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import process from 'node:process';

const file = 'eslint-suppressions.json';
const [base = 'origin/main'] = process.argv.slice(2);

function git(...gitArguments) {
  return execFileSync('git', gitArguments, { encoding: 'utf8' });
}

function totalsByRule(json) {
  const totals = new Map();
  const entries = Object.values(JSON.parse(json)).flatMap((rules) => Object.entries(rules));
  for (const [rule, { count }] of entries) {
    totals.set(rule, (totals.get(rule) ?? 0) + count);
  }
  return totals;
}

git('rev-parse', '--verify', base);
const before = git('ls-tree', '--name-only', base, '--', file)
  ? totalsByRule(git('show', `${base}:${file}`))
  : new Map();
const after = existsSync(file) ? totalsByRule(readFileSync(file, 'utf8')) : new Map();
const risen = [...after].filter(([rule, count]) => before.has(rule) && count > before.get(rule));

for (const [rule, count] of risen) {
  process.stderr.write(
    `${file} allows ${count} of ${rule}, up from ${before.get(rule)} on ${base}. It only goes down: fix the new ones.\n`,
  );
}
process.exitCode = risen.length > 0 ? 1 : 0;
