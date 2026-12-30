import { copyFileSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { setTimeout } from 'node:timers/promises';
import { chromium, type BrowserContext, type Page } from '@playwright/test';
import { addressesToReopen, isAppPage, keepToApp } from './app-address.ts';
import { pictureType, readBrief } from './brief.ts';
import { image, serve, text, tool, type Tool } from './mcp-server.ts';
import { checkPictureReport, checkScreenReport } from './report-rules.ts';
import { noFindings, reportMarkdown, SCREEN_SIZE, SEVERITY, VERDICT, VIEWPORTS, type ScreenSize } from './report.ts';
import {
  chooseInput,
  clickInput,
  noInput,
  pictureInput,
  pressInput,
  reportPictureInput,
  reportProblemInput,
  reportScreenInput,
  screenInput,
  screenSizeInput,
  scrollInput,
  typeInput,
} from './tool-inputs.ts';
import type { ToolName } from './tool-names.ts';
import { required } from '../required.ts';

const appUrl = required(process.env.BROWSER_REVIEW_APP_URL, 'BROWSER_REVIEW_APP_URL is not set');
const outFolder = required(process.env.BROWSER_REVIEW_OUT, 'BROWSER_REVIEW_OUT is not set');
const brief = readBrief(required(process.env.BROWSER_REVIEW_BRIEF, 'BROWSER_REVIEW_BRIEF is not set'));
const findings = noFindings();

const SETTLE_MS = 500;
const MOST_SETTLE_ROUNDS = 8;
const LEFT_THE_APP =
  'That link goes outside the app, such as to WhatsApp, and this review blocks it. It is not broken in the app.';

function writeReport() {
  writeFileSync(path.join(outFolder, 'report.md'), reportMarkdown(brief, findings));
}

const browser = await chromium.launch();

function noteBlockedLink() {
  hasBlockedLink = true;
}

async function openContext(size: ScreenSize, saved?: Awaited<ReturnType<BrowserContext['storageState']>>) {
  const opened = await browser.newContext({
    viewport: VIEWPORTS[size],
    ...(size === SCREEN_SIZE.phone && { isMobile: true, hasTouch: true }),
    ...(saved && { storageState: saved }),
  });
  await opened.route('**/*', keepToApp({ appUrl, onBlocked: noteBlockedLink }));
  opened.on('dialog', (dialog) => void dialog.accept());
  await opened.grantPermissions(['clipboard-read', 'clipboard-write']);
  return opened;
}

let hasBlockedLink = false;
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
  const notes = [
    ...(hasBlockedLink ? [text(LEFT_THE_APP)] : []),
    ...(isNewTab ? [text('This is a new tab. close_tab goes back to the one before.')] : []),
  ];
  hasBlockedLink = false;
  return [...notes, shown];
}

function listed<Item>(list: Item[], number: number, what: string) {
  return required(list[number - 1], `There is no ${what} ${number}.`);
}

type Point = { x: number; y: number };

async function openDropDownAt(tab: Page, point: Point) {
  return tab.evaluate(({ x, y }) => {
    const select = document.elementFromPoint(x, y)?.closest('select');
    if (!select || select.disabled) {
      return null;
    }
    select.focus();
    return [...select.options]
      .filter((option) => !option.disabled)
      .map((option) => ({ label: option.label, isChosen: option.selected }));
  }, point);
}

async function chooseFromDropDown(tab: Page, label: string) {
  const dropDown = tab.locator('select:focus');
  if ((await dropDown.count()) === 0) {
    throw new Error('No drop-down is open. Click one first.');
  }
  const labels = await dropDown.locator('option:enabled').allTextContents();
  if (!labels.includes(label)) {
    throw new Error(`The drop-down has no choice "${label}". It has: ${labels.join(', ')}.`);
  }
  await dropDown.selectOption({ label });
}

const tools: Tool<ToolName>[] = [
  tool({ name: 'look', description: 'See the screen as it is now.', input: noInput, call: shownNow }),
  tool({
    name: 'click',
    description:
      'Click or tap a point, in pixels from the top left of what you see. On a drop-down you are told its choices: pick one with choose.',
    input: clickInput,
    call: async (at) => {
      const choices = await openDropDownAt(newestTab(), at);
      if (choices) {
        const words = choices.map(({ label, isChosen }) => (isChosen ? `${label} (chosen now)` : label));
        return [text(`A drop-down opened. Its choices: ${words.join(', ')}.`), ...(await shownNow())];
      }
      if (size === SCREEN_SIZE.phone) {
        await newestTab().touchscreen.tap(at.x, at.y);
      } else {
        await newestTab().mouse.click(at.x, at.y);
      }
      return shownNow();
    },
  }),
  tool({
    name: 'choose',
    description: 'Pick a choice from the drop-down you just clicked, by its words.',
    input: chooseInput,
    call: async ({ option }) => {
      await chooseFromDropDown(newestTab(), option);
      return shownNow();
    },
  }),
  tool({
    name: 'type',
    description: 'Type text where the cursor is.',
    input: typeInput,
    call: async (input) => {
      await newestTab().keyboard.type(input.text);
      return shownNow();
    },
  }),
  tool({
    name: 'press',
    description: 'Press a key, such as Enter, Tab, Escape, ArrowDown, Backspace or Control+a.',
    input: pressInput,
    call: async ({ key }) => {
      await newestTab().keyboard.press(key);
      return shownNow();
    },
  }),
  tool({
    name: 'scroll',
    description: 'Scroll with the pointer at a point. A positive distance moves down the page.',
    input: scrollInput,
    call: async ({ x, y, distance }) => {
      await newestTab().mouse.move(x, y);
      await newestTab().mouse.wheel(0, distance);
      return shownNow();
    },
  }),
  tool({
    name: 'back',
    description: 'Press the browser Back button.',
    input: noInput,
    call: async () => {
      const tab = newestTab();
      await tab.goBack();
      if (!isAppPage({ address: tab.url(), appUrl })) {
        await tab.goForward();
        throw new Error('There is nothing to go back to.');
      }
      return shownNow();
    },
  }),
  tool({
    name: 'close_tab',
    description: 'Close the newest tab and return to the one before, as when a link opened a new tab.',
    input: noInput,
    call: async () => {
      if (context.pages().length < 2) {
        throw new Error('This is the only tab.');
      }
      await newestTab().close();
      return shownNow();
    },
  }),
  tool({
    name: 'reload',
    description: 'Reload the page.',
    input: noInput,
    call: async () => {
      await newestTab().reload();
      return shownNow();
    },
  }),
  tool({
    name: 'screen_size',
    description:
      'Change between "phone" and "computer" width. You stay signed in, and each tab is opened afresh, so anything open on a page closes and Back has nowhere to go. That is this tool, not the app.',
    input: screenSizeInput,
    call: async (input) => {
      const previous = context;
      const open = previous.pages().map((tab) => tab.url());
      context = await openContext(input.size, await previous.storageState());
      size = input.size;
      await previous.close();
      const addresses = addressesToReopen({ open, appUrl });
      for (const address of addresses) {
        const tab = await context.newPage();
        await tab.goto(address);
      }
      return shownNow();
    },
  }),
  tool({
    name: 'keep_picture',
    description:
      'Keep what you see now as a picture for the report, under a screen number from your list. You are told its picture number.',
    input: screenInput,
    call: async ({ screen }) => {
      listed(brief.screens, screen, 'screen');
      const taken = findings.kept.filter((picture) => picture.screen === screen).length;
      const file = `screen-${screen}-${size}-${taken + 1}.png`;
      writeFileSync(path.join(outFolder, file), await view());
      findings.kept.push({ screen, size, file });
      writeReport();
      return [text(`Kept as picture ${findings.kept.length}, at ${size} width.`)];
    },
  }),
  tool({
    name: 'report_screen',
    description: `Report one screen. verdict is "${VERDICT.clear}", "${VERDICT.hardToUse}" or "${VERDICT.notChecked}". For a screen you could not reach, use "${VERDICT.notChecked}", say in notes how far you got, and leave purpose and next_step out.`,
    input: reportScreenInput,
    call: ({ screen, ...finding }) => {
      listed(brief.screens, screen, 'screen');
      checkScreenReport({ findings, screen, verdict: finding.verdict });
      findings.screens.set(screen, finding);
      writeReport();
      return Promise.resolve([text('Saved.')]);
    },
  }),
  tool({
    name: 'report_problem',
    description: `Report one problem, one call each. sentence: one plain sentence. severity: "${SEVERITY.worthFixing}" when somebody would get stuck, do the wrong thing or think it was broken, otherwise "${SEVERITY.small}". picture: the number keep_picture gave for a picture of this screen and size that shows it. steps: how somebody signed in to a freshly set up app sees it for themselves.`,
    input: reportProblemInput,
    call: ({ picture, screen, ...problem }) => {
      const kept = listed(findings.kept, picture, 'kept picture');
      if (kept.screen !== screen || kept.size !== problem.size) {
        throw new Error(`Not saved: picture ${picture} is of screen ${kept.screen} on a ${kept.size}.`);
      }
      findings.problems.push({ ...problem, screen, file: kept.file });
      writeReport();
      return Promise.resolve([text('Saved.')]);
    },
  }),
  tool({
    name: 'given_picture',
    description: 'See one of the pictures you were asked to check, with the step it goes with.',
    input: pictureInput,
    call: async ({ picture }) => {
      const wanted = listed(brief.pictures, picture, 'picture');
      const type = required(pictureType(wanted.file), `Picture ${picture} is not a kind that can be shown.`);
      const contents = await readFile(wanted.file);
      findings.lookedAt.add(picture);
      return [text(`The step says: ${wanted.step}`), image(contents, type)];
    },
  }),
  tool({
    name: 'report_picture',
    description:
      'Report one checked picture: whether it shows what its step says, and what it shows. A ring or mark in it must be on the thing the step names. When it does not, also give sentence (the problem, in one plain sentence), size ("phone" or "computer", as the picture shows) and steps (how somebody signed in to a freshly set up app finds the picture and sees what is wrong).',
    input: reportPictureInput,
    call: ({ picture, shows, problem }) => {
      const wanted = listed(brief.pictures, picture, 'picture');
      checkPictureReport({ findings, picture });
      if (problem) {
        const file = `help-picture-${picture}${path.extname(wanted.file)}`;
        copyFileSync(wanted.file, path.join(outFolder, file));
        findings.pictures.set(picture, { shows, problem: { ...problem, file } });
      } else {
        findings.pictures.set(picture, { shows });
      }
      writeReport();
      return Promise.resolve([text('Saved.')]);
    },
  }),
];

writeReport();
await serve({ tools, input: process.stdin, output: process.stdout });
await browser.close();
