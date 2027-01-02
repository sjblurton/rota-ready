// What `gh pr ready` refuses in a PR's description, whatever the reviews said.
// guard-pr-review.mjs asks it about the PR on GitHub, and `pnpm pr:check` about a body in a file.
// Each `...Reason` takes the body and what to call the description, and returns the lines that say what is wrong, or null.

const listHeading = /^## (?:differences left|product gaps left|left undone or unchecked)\b/i;
const exactListHeading = /^## (?:differences left|product gaps left|left undone or unchecked)$/i;
const listTitle = 'Left undone or unchecked';
const oldListTitles = ['Differences left', 'Product gaps left'];
const attributionLine =
  /^(?:🤖 Generated with \[Claude Code\]\(https:\/\/claude\.com\/claude-code\)|https:\/\/claude\.ai\/code\/session_\w+)$/;
const settledBullet = /^- (?:#\d+|Leave): \S/;
const triedTitle = 'What the browser reviewer tried';
const triedHeading = new RegExp(String.raw`^## ${triedTitle}\s*$`, 'i');
// A description headed this way was written before the browser reviewer was asked for.
const olderDescription = /^## test it yourself\b/im;
const htmlComment = /<!--[\s\S]*?-->/g;
// The alert the description starts with, after any HTML comments, and the parts inside it.
const leadingComments = /^(?:\s*<!--[\s\S]*?-->)*\s*/;
const careBox = /^> \[!CAUTION\](?:\n>.*)*/;
const carePoint = (title) => ({ title, pattern: new RegExp(String.raw`^> - \*\*${title}:\*\*[ \t]+(?!<)\S`, 'm') });
const careParts = [
  { title: 'Merge with care', pattern: /^> \*\*Merge with care: (?!<).*\S\*\*[ \t]*$/m },
  carePoint('What could go wrong'),
  carePoint('How to undo it'),
  carePoint('Check after merging'),
];
// GitHub's closing words, wherever they stand outside code and comments.
const closedTicket = /\b(?:close[sd]?|fix(?:es|ed)?|resolve[sd]?):?[ \t]+#(\d+)/gi;
const partlyDoneTicket = /\bpart of:?[ \t]+#(\d+)/gi;
export const codeOrComment =
  /^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:^ {0,3}\1[`~]*[ \t]*$|(?![\s\S]))|<!--[\s\S]*?-->|(`+)[^\n]*?\2/gm;

export function ticketsIn(text) {
  const ticketsNamed = (pattern) => [...text.matchAll(pattern)].map(([, ticket]) => ticket);
  const closed = ticketsNamed(closedTicket);
  return closed.length > 0 ? closed : ticketsNamed(partlyDoneTicket);
}

// `codeOrComment` only comes close to how GitHub reads Markdown, and can take out more than GitHub would.
// A body that names a ticket, with none left afterwards, is refused, so the check is never skipped in silence.
export function isTicketHidden(body) {
  return ticketsIn(body).length > 0 && ticketsIn(body.replaceAll(codeOrComment, '')).length === 0;
}

export function hiddenTicketReason({ subject, body }) {
  if (!isTicketHidden(body)) {
    return null;
  }
  return [
    `Blocked: ${subject} names a ticket only where it reads as code or a comment.`,
    'Put `Closes #<n>` or `Part of #<n>` on a line of its own outside code, above any code block,',
    'then run the command again.',
  ];
}

function unsettledLines(body) {
  let isList = false;
  let hasBullet = false;
  return body.split('\n').filter((rawLine) => {
    const line = rawLine.trimEnd();
    if (line.startsWith('## ')) {
      isList = listHeading.test(line);
      hasBullet = false;
      return isList && !exactListHeading.test(line);
    }
    const isContinuation = hasBullet && /^\s/.test(line);
    if (!isList || !line || isContinuation || attributionLine.test(line)) {
      return false;
    }
    hasBullet = settledBullet.test(line);
    return !hasBullet && line !== 'None';
  });
}

function missingTitles(body) {
  const hasHeading = (title) => new RegExp(String.raw`^## ${title}\b`, 'im').test(body);
  if (hasHeading(listTitle)) {
    return [];
  }
  if (oldListTitles.some(hasHeading)) {
    return oldListTitles.filter((title) => !hasHeading(title));
  }
  return [listTitle];
}

function emptyListHeadings(body) {
  return body
    .split(/^(?=## )/m)
    .map((section) => section.split('\n').map((line) => line.trimEnd()))
    .filter(([heading]) => exactListHeading.test(heading))
    .filter(([, ...lines]) => lines.every((line) => !line || attributionLine.test(line)))
    .map(([heading]) => heading);
}

function missingCareParts(body) {
  const text = body.replaceAll('\r\n', '\n').replace(leadingComments, '');
  const [box = ''] = careBox.exec(text) ?? [];
  return careParts.filter(({ pattern }) => !pattern.test(box)).map(({ title }) => title);
}

export function unsettledReason({ subject, body }) {
  const unsettled = [
    ...missingTitles(body).map(
      (title) => `No \`## ${title}\` heading. Add it, with \`None\` under it if there is nothing to list.`,
    ),
    ...emptyListHeadings(body).map(
      (heading) => `Nothing under \`${heading}\`. Write \`None\` if there is nothing to list.`,
    ),
    ...unsettledLines(body),
  ];
  if (unsettled.length === 0) {
    return null;
  }
  return [
    `Blocked: ${subject} has unsettled gaps or differences:`,
    ...unsettled.map((entry) => `  ${entry}`),
    `Under \`## ${listTitle}\`, write \`None\`, or bullets that start \`- #123:\` or \`- Leave:\`.`,
    'The same holds under the older `## Differences left` and `## Product gaps left`.',
    'Only an indented line may carry on a bullet. The format is in the `rota-pr` skill, **Left undone or unchecked**.',
    'Edit the PR body, then run the command again.',
  ];
}

export function triedSectionReason({ subject, body }) {
  if (olderDescription.test(body)) {
    return null;
  }
  const sections = body.replaceAll(htmlComment, '').split(/^(?=## )/m);
  const [, ...lines] =
    sections.map((section) => section.split('\n')).find(([heading]) => triedHeading.test(heading)) ?? [];
  if (lines.some((line) => line.trim() && !attributionLine.test(line.trim()))) {
    return null;
  }
  return [
    `Blocked: ${subject} had a browser review, and \`## ${triedTitle}\` is missing or empty.`,
    'The format is in the `rota-pr` skill, **What the browser reviewer tried**. Edit the PR body, then run the command again.',
  ];
}

export function careBoxReason({ subject, body }) {
  const missing = missingCareParts(body);
  if (missing.length === 0) {
    return null;
  }
  return [
    `Blocked: ${subject} needs care, and the box its description must start with is missing:`,
    ...missing.map((title) => `  **${title}:**`),
    'The format is in the `rota-pr` skill, **Merge with care**. Edit the PR body, then run the command again.',
  ];
}
