// Turns a browser review's report into the comment to post: uploads the pictures the report shows with
// pr-shot.sh, puts their addresses in place of the file names, and writes comment.md beside the report.
// Run by hand after `pnpm browser-review`: pnpm browser-review:comment <pr> <out folder>
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const [pullRequest, folder] = process.argv.slice(2);
if (!pullRequest || !folder) {
  throw new Error('Usage: pnpm browser-review:comment <pr> <out folder>');
}

const PICTURE = /src="([^"/]+)"/g;
const UPLOADED = /^!\[[^\]]*\]\((\S+\/([^/\s]+))\)$/gm;

const report = readFileSync(path.join(folder, 'report.md'), 'utf8');
const names = [...new Set([...report.matchAll(PICTURE)].map(([, name]) => name))];
const files = names.map((name) => path.join(folder, name));
const uploaded =
  files.length > 0
    ? execFileSync(path.join(import.meta.dirname, 'pr-shot.sh'), [pullRequest, ...files], { encoding: 'utf8' })
    : '';
const addresses = new Map([...uploaded.matchAll(UPLOADED)].map(([, address, name]) => [name, address]));

const linked = report.replaceAll(PICTURE, (_whole, name) => {
  const address = addresses.get(name);
  if (!address) {
    throw new Error(`No address for ${name}`);
  }
  return `src="${address}"`;
});

writeFileSync(path.join(folder, 'comment.md'), `> *Written by Claude Code.*\n\n${linked}`);
