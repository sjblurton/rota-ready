import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import GithubSlugger from 'github-slugger';
import { defineConfig, type MarkdownRenderer } from 'vitepress';

const root = path.resolve(import.meta.dirname, '../..');
const repository = 'https://github.com/sjblurton/rota-ready';
const leavesTheRepository = /^(?:[a-z][a-z0-9+.-]*:|\/\/|#|\/)/i;
const pageFolders = new Set(['docs/how-its-built', 'docs/developing', 'docs/adr']);
const readme = 'README.md';

const namesIn = (folder: string) => readdirSync(path.join(root, folder));

type LeftOutArguments = { folder: string; kept: Set<string> };

function leftOut({ folder, kept }: LeftOutArguments) {
  const entries = readdirSync(path.join(root, folder), { withFileTypes: true });
  const others = entries.filter((entry) => !kept.has(path.posix.join(folder, entry.name)));
  return others
    .filter((entry) => entry.isDirectory() || entry.name.endsWith('.md'))
    .map((entry) => path.posix.join(folder, entry.name, entry.isDirectory() ? '**' : ''));
}

const notOnTheSite = [
  ...leftOut({ folder: '.', kept: new Set([readme, 'docs', 'node_modules']) }),
  ...leftOut({ folder: 'docs', kept: pageFolders }),
  ...[...pageFolders].map((folder) => `${folder}/*/**`),
];

const bareSource = /(<img[^>]*\ssrc=")(?![a-z]+:|\.|\/)/g;

const isPage = (file: string) => file === readme || (file.endsWith('.md') && pageFolders.has(path.posix.dirname(file)));

const isPicture = (file: string) => /\.(?:gif|jpe?g|png|svg|webp)$/.test(file);

function onGitHub(file: string) {
  const kind = path.extname(file) ? 'blob' : 'tree';
  return `${repository}/${kind}/main/${file}`;
}

type LinkFromPageArguments = { page: string; link: string };

function linkFromPage({ page, link }: LinkFromPageArguments) {
  if (leavesTheRepository.test(link)) {
    return link;
  }
  const [pathPart = '', hash] = link.split('#', 2);
  const target = path.posix.join(path.posix.dirname(page), pathPart);
  const suffix = hash ? `#${hash}` : '';
  if (target === readme) {
    return `/${suffix}`;
  }
  if (isPage(target) || isPicture(target)) {
    return link;
  }
  return `${onGitHub(target)}${suffix}`;
}

type Rendering = { path: string; realPath?: string };

const isRendering = (env: unknown): env is Rendering => typeof env === 'object' && env !== null && 'path' in env;

function pageBeingRendered(env: unknown) {
  if (!isRendering(env)) {
    throw new Error('VitePress rendered a page without saying which file it is');
  }
  return path.relative(root, env.realPath ?? env.path);
}

function sendLinksOffTheSiteToGitHub(md: MarkdownRenderer) {
  md.core.ruler.push('links-off-the-site', ({ tokens, env }) => {
    const page = pageBeingRendered(env);
    const inline = tokens.flatMap((token) => token.children ?? []);
    const links = inline.filter((token) => token.type === 'link_open');
    for (const link of links) {
      link.attrSet('href', linkFromPage({ page, link: link.attrGet('href') ?? '' }));
    }
  });
}

function startBarePicturesWithADot(md: MarkdownRenderer) {
  md.core.ruler.push('bare-pictures', ({ tokens }) => {
    const all = tokens.flatMap((token) => [token, ...(token.children ?? [])]);
    const raw = all.filter((token) => token.type.startsWith('html'));
    for (const html of raw) {
      html.content = html.content.replaceAll(bareSource, '$1./');
    }
  });
}

function fitTheRepositorysPages(md: MarkdownRenderer) {
  sendLinksOffTheSiteToGitHub(md);
  startBarePicturesWithADot(md);
}

type PageInArguments = { folder: string; name: string };

function pageIn({ folder, name }: PageInArguments) {
  const text = readFileSync(path.join(root, folder, name), 'utf8');
  const title = /^# (.+)$/m.exec(text)?.[1] ?? name;
  return { text: title.replaceAll('`', ''), link: `/${folder}/${name.replace(/\.md$/, '')}` };
}

function pagesIn(folder: string, first: string[] = []) {
  const names = namesIn(folder).filter((name) => name.endsWith('.md'));
  const pinned = first.map((name) => `${name}.md`);
  const rest = names.filter((name) => !pinned.includes(name)).toSorted();
  return [...pinned, ...rest].map((name) => pageIn({ folder, name }));
}

const howItsBuilt = pagesIn('docs/how-its-built', [
  'how-i-work-with-ai-agents',
  'how-the-ai-drafts-a-rota',
  'how-the-api-is-built',
  'how-the-ui-is-built',
]);
const developing = pagesIn('docs/developing', ['run-it-yourself', 'commands']);
const decisions = pagesIn('docs/adr');

const siteStyles = [
  'html:root { --vp-c-brand-1: #005642; --vp-c-brand-2: #00705a; --vp-c-brand-3: #005642; }',
  'html.dark { --vp-c-brand-1: #56d0af; --vp-c-brand-2: #3fb897; --vp-c-brand-3: #00705a; }',
  '.vp-doc a > img { display: inline-block; margin-right: 4px; }',
  '.vp-doc p[align]:first-child { text-align: left; }',
].join(' ');

export default defineConfig({
  title: 'Rota Ready',
  description: 'Staff rotas for UK pubs and restaurants: how it is built, and how to work on it.',
  lang: 'en-GB',
  base: '/rota-ready/',
  srcDir: '..',
  srcExclude: notOnTheSite,
  rewrites: { [readme]: 'index.md' },
  ignoreDeadLinks: 'localhostLinks',
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/rota-ready/favicon.svg' }],
    ['style', {}, siteStyles],
  ],
  vite: { publicDir: 'apps/web/public', optimizeDeps: { entries: ['docs/**/*.html'] } },
  markdown: {
    anchor: { slugify: (heading) => new GithubSlugger().slug(heading) },
    config: fitTheRepositorysPages,
  },
  themeConfig: {
    logo: '/favicon.svg',
    search: { provider: 'local' },
    nav: [
      { text: 'How it’s built', link: howItsBuilt[0]?.link ?? '/' },
      { text: 'Developing', link: developing[0]?.link ?? '/' },
      { text: 'Decisions', link: '/docs/developing/decisions' },
    ],
    sidebar: [
      { text: 'How it’s built', items: howItsBuilt },
      { text: 'Developing', collapsed: true, items: developing },
      { text: 'Decisions', collapsed: true, items: decisions },
    ],
    socialLinks: [{ icon: 'github', link: repository }],
    outline: [2, 3],
  },
});
