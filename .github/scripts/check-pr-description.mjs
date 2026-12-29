// Fails a PR whose description is over 400 words.
// CI runs it on each PR, in the Formatting job.
// To run it yourself: gh api repos/sjblurton/rota-ready/pulls/<number> | node .github/scripts/check-pr-description.mjs
// Pictures, link addresses and collapsed <details> blocks aren't counted.
// Dependabot's PRs pass, and so do PRs opened before 2027-01-05 that use the old headings.
import process from 'node:process';

const wordLimit = 400;
const oldHeadings = /^## (?:differences|product gaps) left\b/im;
const oldHeadingsAllowedUntil = '2027-01-05';
const codeFence = /^ {0,3}(?<fence>`{3,}(?=[^`\n]*$)|~{3,})[\s\S]*?(?:^ {0,3}\k<fence>[`~]*[ \t\r]*$|(?![\s\S]))/;
const hiddenBlock = /^ {0,3}(?<hidden><!--[\s\S]*?-->|<details>[\s\S]*?<\/details>)/;
const inlineCode = /(?<!`)(?<ticks>`+)(?!`)(?:(?!\n[ \t\r]*\n)[\s\S])*?(?<!`)\k<ticks>(?!`)/;
const codeOrHiddenBlock = new RegExp([codeFence, hiddenBlock, inlineCode].map(({ source }) => source).join('|'), 'gm');
const notCounted = [
  /!\[[^\]\n]*\]\([^)\n]*\)/g,
  /(?<=\])\([^)\n]*\)/g,
  /<\/?[a-z][^>\n]*>/gi,
  /^(?:🤖 Generated with .*|https:\/\/claude\.ai\/code\/session_\w+)\r?$/gm,
];

function wordsIn(description) {
  let counted = description.replaceAll(codeOrHiddenBlock, (...match) => (match.at(-1).hidden ? ' ' : match[0]));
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
