import process from 'node:process';

const wordLimit = 400;
const oldHeadings = /^## (?:differences|product gaps) left\b/im;
const oldHeadingsAllowedUntil = '2027-01-05';
const notCounted = [
  /<!--[\s\S]*?-->/g,
  /<details>[\s\S]*?<\/details>/gi,
  /!\[[^\]]*\]\([^)]*\)/g,
  /(?<=\])\([^)]*\)/g,
  /<\/?[a-z][^>]*>/gi,
  /^(?:🤖 Generated with .*|https:\/\/claude\.ai\/code\/session_\w+)\r?$/gm,
];

function wordsIn(description) {
  let counted = description;
  for (const leftOut of notCounted) {
    counted = counted.replaceAll(leftOut, ' ');
  }
  return counted.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
}

let stdin = '';
for await (const chunk of process.stdin) {
  stdin += chunk;
}
const { body, user, created_at: createdAt } = JSON.parse(stdin);
const isDependabot = user.login === 'dependabot[bot]';
const isFromBeforeTheLimit = createdAt < oldHeadingsAllowedUntil && oldHeadings.test(body);
const words = wordsIn(body ?? '');

if (!isDependabot && !isFromBeforeTheLimit && words > wordLimit) {
  process.stderr.write(
    [
      `::error::The PR description has ${words} words, and the limit is ${wordLimit}.`,
      'Move test results, how tests were proved to fail and fixed review findings out of it.',
      'Put anything a reviewer still needs in a collapsed <details> block, which is not counted.',
      'Then re-run this job: it reads the description again. The format is in .claude/skills/rota-pr/SKILL.md.',
      '',
    ].join('\n'),
  );
  process.exitCode = 1;
}
