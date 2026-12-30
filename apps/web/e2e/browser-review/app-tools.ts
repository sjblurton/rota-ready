import { writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { setTimeout } from 'node:timers/promises';
import { chromium, type BrowserContext } from '@playwright/test';
import { isAppPage } from './app-address.ts';
import { codeIn, readBrief } from './brief.ts';
import { image, serve, text, type Tool } from './mcp-server.ts';
import {
  noFindings,
  reportMarkdown,
  SCREEN_SIZE,
  VERDICT,
  VIEWPORTS,
  type ScreenSize,
  type Verdict,
} from './report.ts';
import { required } from '../required.ts';

const appUrl = required(process.env.BROWSER_REVIEW_APP_URL, 'BROWSER_REVIEW_APP_URL is not set');
const outFolder = required(process.env.BROWSER_REVIEW_OUT, 'BROWSER_REVIEW_OUT is not set');
const brief = readBrief(required(process.env.BROWSER_REVIEW_BRIEF, 'BROWSER_REVIEW_BRIEF is not set'));
const findings = noFindings();

const SETTLE_MS = 500;
const MOST_SETTLE_ROUNDS = 8;

function writeReport() {
  writeFileSync(path.join(outFolder, 'report.md'), reportMarkdown(brief, findings));
}

const browser = await chromium.launch();

async function openContext(size: ScreenSize, saved?: Awaited<ReturnType<BrowserContext['storageState']>>) {
  const opened = await browser.newContext({
    viewport: VIEWPORTS[size],
    ...(size === SCREEN_SIZE.phone && { isMobile: true, hasTouch: true }),
    ...(saved && { storageState: saved }),
  });
  await opened.route('**/*', (route) => {
    const request = route.request();
    const isShowable = request.resourceType() !== 'document' || isAppPage({ address: request.url(), appUrl });
    return isShowable ? route.continue() : route.abort();
  });
  opened.on('dialog', (dialog) => void dialog.accept());
  await opened.grantPermissions(['clipboard-read', 'clipboard-write']);
  return opened;
}

let size: ScreenSize = SCREEN_SIZE.computer;
let context = await openContext(size);
const firstTab = await context.newPage();
await firstTab.goto(appUrl);

function newestTab() {
  return required(context.pages().at(-1), 'No tab is open.');
}

function screenshot() {
  return newestTab().screenshot({ style: 'vite-error-overlay { display: none !important }' });
}

async function view() {
  let shown = await screenshot();
  for (let round = 0; round < MOST_SETTLE_ROUNDS; round += 1) {
    await setTimeout(SETTLE_MS);
    const next = await screenshot();
    if (next.equals(shown)) {
      return next;
    }
    shown = next;
  }
  return shown;
}

async function shownNow() {
  const shown = image(await view());
  const isNewTab = context.pages().length > 1;
  return isNewTab ? [text('This is a new tab. close_tab goes back to the one before.'), shown] : [shown];
}

const number = { type: 'number' };
const string = { type: 'string' };
const boolean = { type: 'boolean' };

function numbered(value: unknown, list: unknown[], what: string) {
  const index = Number(value);
  if (!Number.isSafeInteger(index) || index < 1 || index > list.length) {
    throw new Error(`There is no ${what} ${String(value)}.`);
  }
  return index;
}

function plain(value: unknown) {
  const written = String(value).trim();
  const found = codeIn(written);
  if (found) {
    throw new Error(`Not saved: "${found}" reads as code or a file name. Say it in a person's words.`);
  }
  return written.replaceAll(/\s+/g, ' ');
}

const tools: Tool[] = [
  { name: 'look', description: 'See the screen as it is now.', call: shownNow },
  {
    name: 'click',
    description: 'Click or tap a point, in pixels from the top left of what you see.',
    properties: { x: number, y: number },
    call: async ({ x, y }) => {
      if (size === SCREEN_SIZE.phone) {
        await newestTab().touchscreen.tap(Number(x), Number(y));
      } else {
        await newestTab().mouse.click(Number(x), Number(y));
      }
      return shownNow();
    },
  },
  {
    name: 'type',
    description: 'Type text where the cursor is.',
    properties: { text: string },
    call: async (input) => {
      await newestTab().keyboard.type(String(input.text));
      return shownNow();
    },
  },
  {
    name: 'press',
    description: 'Press a key, such as Enter, Tab, Escape, ArrowDown, Backspace or Control+a.',
    properties: { key: string },
    call: async ({ key }) => {
      await newestTab().keyboard.press(String(key));
      return shownNow();
    },
  },
  {
    name: 'scroll',
    description: 'Scroll with the pointer at a point. A positive distance moves down the page.',
    properties: { x: number, y: number, distance: number },
    call: async ({ x, y, distance }) => {
      await newestTab().mouse.move(Number(x), Number(y));
      await newestTab().mouse.wheel(0, Number(distance));
      return shownNow();
    },
  },
  {
    name: 'back',
    description: 'Press the browser Back button.',
    call: async () => {
      const tab = newestTab();
      await tab.goBack();
      if (!isAppPage({ address: tab.url(), appUrl })) {
        await tab.goForward();
        throw new Error('There is nothing to go back to.');
      }
      return shownNow();
    },
  },
  {
    name: 'close_tab',
    description: 'Close the newest tab and return to the one before, as when a link opened a new tab.',
    call: async () => {
      if (context.pages().length < 2) {
        throw new Error('This is the only tab.');
      }
      await newestTab().close();
      return shownNow();
    },
  },
  {
    name: 'reload',
    description: 'Reload the page.',
    call: async () => {
      await newestTab().reload();
      return shownNow();
    },
  },
  {
    name: 'screen_size',
    description:
      'Change between "phone" and "computer" width. You stay signed in, and each tab is opened afresh, so anything open on a page closes and Back has nowhere to go. That is this tool, not the app.',
    properties: { size: { type: 'string', enum: Object.values(SCREEN_SIZE) } },
    call: async (input) => {
      const wanted = input.size === SCREEN_SIZE.phone ? SCREEN_SIZE.phone : SCREEN_SIZE.computer;
      const previous = context;
      const open = previous.pages().map((tab) => tab.url());
      const addresses = open.filter((address) => isAppPage({ address, appUrl }));
      context = await openContext(wanted, await previous.storageState());
      size = wanted;
      await previous.close();
      for (const address of addresses) {
        const tab = await context.newPage();
        await tab.goto(address);
      }
      return shownNow();
    },
  },
  {
    name: 'keep_picture',
    description: 'Keep what you see now as a picture for the report, under a screen number from your list.',
    properties: { screen: number },
    call: async ({ screen }) => {
      const wanted = numbered(screen, brief.screens, 'screen');
      const taken = findings.kept.filter((picture) => picture.screen === wanted).length;
      const file = `screen-${wanted}-${size}-${taken + 1}.png`;
      writeFileSync(path.join(outFolder, file), await view());
      findings.kept.push({ screen: wanted, size, file });
      writeReport();
      return [text(`Kept, at ${size} width.`)];
    },
  },
  {
    name: 'report_screen',
    description: `Report one screen. verdict is "${VERDICT.clear}", "${VERDICT.hardToUse}" or "${VERDICT.notChecked}". For a screen you could not reach, use "${VERDICT.notChecked}" and say in notes how far you got, leaving purpose and next_step empty.`,
    properties: {
      screen: number,
      verdict: { type: 'string', enum: Object.values(VERDICT) },
      purpose: string,
      next_step: string,
      notes: string,
    },
    call: (input) => {
      const screen = numbered(input.screen, brief.screens, 'screen');
      const verdict = Object.values<string>(VERDICT).includes(String(input.verdict))
        ? (input.verdict as Verdict)
        : undefined;
      if (!verdict) {
        throw new Error(`Not saved: there is no verdict ${String(input.verdict)}.`);
      }
      const sizes = new Set(findings.kept.filter((picture) => picture.screen === screen).map((kept) => kept.size));
      if (verdict !== VERDICT.notChecked && sizes.size < Object.values(SCREEN_SIZE).length) {
        throw new Error('Not saved: keep a picture of this screen at phone width and at computer width first.');
      }
      findings.screens.set(screen, {
        verdict,
        purpose: plain(input.purpose),
        nextStep: plain(input.next_step),
        notes: plain(input.notes),
      });
      writeReport();
      return Promise.resolve([text('Saved.')]);
    },
  },
  {
    name: 'given_picture',
    description: 'See one of the pictures you were asked to check, with the step it goes with.',
    properties: { picture: number },
    call: async ({ picture }) => {
      const index = numbered(picture, brief.pictures, 'picture') - 1;
      const wanted = required(brief.pictures[index], `There is no picture ${index + 1}.`);
      const png = await readFile(wanted.file);
      return [text(`The step says: ${wanted.step}`), image(png)];
    },
  },
  {
    name: 'report_picture',
    description:
      'Report one checked picture: whether it shows what its step says, and what it shows. A ring or mark in it must be on the thing the step names.',
    properties: { picture: number, matches: boolean, shows: string },
    call: (input) => {
      const picture = numbered(input.picture, brief.pictures, 'picture');
      findings.pictures.set(picture, { matches: input.matches === true, shows: plain(input.shows) });
      writeReport();
      return Promise.resolve([text('Saved.')]);
    },
  },
];

writeReport();
await serve({ tools, input: process.stdin, output: process.stdout });
await browser.close();
