// Checks every Markdown page in the repo: no link to a missing file or heading, and no page over its folder's word limit.
// CI runs it on each PR, docs-only ones included, in the Formatting job.
// To run it yourself: pnpm check:docs. The rules for a page are in docs/developing/writing-pages.md.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import GithubSlugger from 'github-slugger';
import { fromMarkdown } from 'mdast-util-from-markdown';

const wordLimits = { 'docs/developing/': 1000, 'docs/how-its-built/': 900 };
const runningText = new Set(['paragraph', 'heading', 'emphasis', 'strong', 'link', 'linkReference']);
// YAML between two --- lines at the very top of a file, as skills have.
const frontMatter = /^---\n[\s\S]*?\n---\n/;
// An HTML comment, or a tag.
const htmlMarkup = /<!--[\s\S]*?-->|<[^>]*>/g;
// The value of an href, src, id or name attribute.
const linkAttributes = /\s(?:href|src)\s*=\s*["']([^"']*)["']/g;
const anchorAttributes = /\s(?:id|name)\s*=\s*["']([^"']*)["']/g;
// Starts with a scheme such as https: or mailto:, or with //, so it leaves the repo.
const leavesTheRepository = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;

function textOf(node) {
  if (node.type === 'text' || node.type === 'inlineCode') {
    return node.value;
  }
  if (node.type === 'html') {
    return node.value.replaceAll(htmlMarkup, ' ');
  }
  if (node.type === 'break') {
    return ' ';
  }
  const separator = runningText.has(node.type) ? '' : ' ';
  return (node.children ?? []).map(textOf).join(separator);
}

function nodesIn(node) {
  return [node, ...(node.children ?? []).flatMap(nodesIn)];
}

function attributesIn(node, attribute) {
  if (node.type !== 'html') {
    return [];
  }
  return [...node.value.matchAll(attribute)].map(([, value]) => value);
}

function linksFrom(node) {
  const urls = ['link', 'image', 'definition'].includes(node.type) ? [node.url] : attributesIn(node, linkAttributes);
  return urls.map((url) => ({ url, line: node.position.start.line }));
}

function readPage(file) {
  const markdown = readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
  const body = markdown.replace(frontMatter, (matter) => matter.replaceAll(/[^\n]/g, ''));
  const tree = fromMarkdown(body);
  const nodes = nodesIn(tree);
  const slugger = new GithubSlugger();
  const headings = nodes
    .filter((node) => node.type === 'heading')
    .map((heading) =>
      slugger.slug(textOf({ ...heading, children: heading.children.filter(({ type }) => type !== 'image') })),
    );
  return {
    anchors: new Set([...headings, ...nodes.flatMap((node) => attributesIn(node, anchorAttributes))]),
    links: nodes.flatMap(linksFrom),
    words: textOf(tree)
      .split(/\s+/)
      .filter((word) => /[\p{L}\p{N}]/u.test(word)).length,
  };
}

const listed = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '*.md'], {
  encoding: 'utf8',
});
const files = listed.split('\0').filter((file) => file && existsSync(file));
const pages = new Map(files.map((file) => [file, readPage(file)]));

function targetOf({ file, pathPart }) {
  if (!pathPart) {
    return file;
  }
  const from = pathPart.startsWith('/') ? '.' : path.dirname(file);
  return path.join(from, decodeURIComponent(pathPart));
}

function problemWith({ file, url }) {
  if (leavesTheRepository.test(url)) {
    return;
  }
  const [beforeHash, anchor] = url.split('#', 2);
  const target = targetOf({ file, pathPart: beforeHash.split('?', 1)[0] });
  if (!existsSync(target)) {
    return 'no such file';
  }
  if (!anchor || !pages.has(target)) {
    return;
  }
  if (!pages.get(target).anchors.has(decodeURIComponent(anchor))) {
    return 'no such heading';
  }
}

function brokenLinksIn([file, { links }]) {
  return links.flatMap(({ url, line }) => {
    const problem = problemWith({ file, url });
    return problem ? [`${file}:${line}: broken link ${url} (${problem}).`] : [];
  });
}

function overLimit([file, { words }]) {
  const folder = Object.keys(wordLimits).find((prefix) => file.startsWith(prefix));
  if (!folder || words <= wordLimits[folder]) {
    return [];
  }
  return [`${file}: ${words} words, and the limit is ${wordLimits[folder]}.`];
}

const problems = [...pages].flatMap((page) => [...overLimit(page), ...brokenLinksIn(page)]);

if (problems.length > 0) {
  process.stderr.write(`${problems.join('\n')}\n`);
  process.exitCode = 1;
} else {
  process.stdout.write(`Checked ${pages.size} pages: no broken links, none over its word limit.\n`);
}
