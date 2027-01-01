import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { setTimeout } from 'node:timers/promises';
import { chromium, type BrowserContext, type Page } from '@playwright/test';
import { gifOf } from '../gif-of-shots.ts';
import { POINTER, showPointer, slidePointer } from '../gif-pointer.ts';
import { aimPointer } from './aim.ts';
import { addressesToReopen, keepToApp } from './app-address.ts';
import { goBackInApp } from './back.ts';
import { breakTools, type BreakControls } from './break-tools.ts';
import { readBrief } from './brief.ts';
import { sayTheTabCameBack } from './came-back.ts';
import { camera } from './camera.ts';
import { image, serve, text, tool, type Tool } from './mcp-server.ts';
import { listed } from './listed.ts';
import { isBreakable, outage } from './outage.ts';
import { gifWithin, recording } from './recording.ts';
import { checkExpectation, checkPictureReport } from './report-rules.ts';
import { reportTools } from './report-tools.ts';
import { shownPicture } from './shown-picture.ts';
import {
  noFindings,
  PICTURE_TYPE,
  reportMarkdown,
  SCREEN_SIZE,
  VIEWPORTS,
  type PictureType,
  type ScreenSize,
} from './report.ts';
import {
  chooseInput,
  clickInput,
  noInput,
  pictureInput,
  pressInput,
  reportPictureInput,
  screenInput,
  screenSizeInput,
  scrollInput,
  typeInput,
  waitInput,
} from './tool-inputs.ts';
import type { ToolName } from './tool-names.ts';
import { required } from '../required.ts';

const appUrl = required(process.env.BROWSER_REVIEW_APP_URL, 'BROWSER_REVIEW_APP_URL is not set');
const outFolder = required(process.env.BROWSER_REVIEW_OUT, 'BROWSER_REVIEW_OUT is not set');
const brief = readBrief(required(process.env.BROWSER_REVIEW_BRIEF, 'BROWSER_REVIEW_BRIEF is not set'));
const findings = noFindings();

const SETTLE_MS = 500;
const BETWEEN_FRAMES_MS = 100;
const GIF_WIDTHS: Record<ScreenSize, number[]> = {
  [SCREEN_SIZE.phone]: [VIEWPORTS.phone.width, 300],
  [SCREEN_SIZE.computer]: [800, 640],
};
const CHECKLIST = new URL('../../../../.claude/skills/owner-testing/break-it.md', import.meta.url);
const BROKEN =
  'Requests are failing or hanging because you asked for it: that is not the app. The app may try again a few times before saying anything, so use wait. mend_requests ends it.';
const LEFT_THE_APP =
  'That link goes outside the app, such as to WhatsApp, and this review blocks it. It is not broken in the app.';

function writeReport() {
  writeFileSync(path.join(outFolder, 'report.md'), reportMarkdown(brief, findings));
}

const browser = await chromium.launch();
const requests = outage({ setOffline: (isOffline) => context.setOffline(isOffline) });

function noteBlockedLink() {
  hasBlockedLink = true;
}

async function pngOfSvg(svg: Buffer) {
  const page = await browser.newPage();
  await page.setContent(`<img src="data:image/svg+xml;base64,${svg.toString('base64')}" style="width: 600px">`);
  const png = await page.locator('img').screenshot();
  await page.close();
  return png;
}

async function openContext(size: ScreenSize, saved?: Awaited<ReturnType<BrowserContext['storageState']>>) {
  const opened = await browser.newContext({
    viewport: VIEWPORTS[size],
    ...(size === SCREEN_SIZE.phone && { isMobile: true, hasTouch: true }),
    ...(saved && { storageState: saved }),
  });
  await opened.route('**/*', keepToApp({ appUrl, onBlocked: noteBlockedLink }));
  await opened.route(isBreakable, (route) => requests.handle(route));
  opened.on('page', (tab) => {
    current = tab;
  });
  opened.on('dialog', (dialog) => void dialog.accept());
  await opened.grantPermissions(['clipboard-read', 'clipboard-write']);
  return opened;
}

let hasBlockedLink = false;
let current: Page | undefined;
let size: ScreenSize = SCREEN_SIZE.computer;
let context = await openContext(size);
const firstTab = await context.newPage();
await firstTab.goto(appUrl);

function currentTab() {
  const open = current && !current.isClosed() ? current : context.pages().at(-1);
  return required(open, 'No tab is open.');
}

function screenshot() {
  return currentTab().screenshot({ style: 'vite-error-overlay { display: none !important }' });
}

const shots = camera({ take: screenshot, pause: () => setTimeout(SETTLE_MS) });
function takePointersOff() {
  const offEachTab = context
    .pages()
    .map((tab) => tab.evaluate((id) => document.querySelector(`#${id}`)?.remove(), POINTER.id).catch(() => undefined));
  return Promise.all(offEachTab);
}

const film = recording({
  take: screenshot,
  pause: () => setTimeout(BETWEEN_FRAMES_MS),
  now: () => performance.now(),
  tidy: takePointersOff,
});

function tabNote() {
  const open = context.pages();
  if (open.length < 2) {
    return [];
  }
  const where = `This is tab ${open.indexOf(currentTab()) + 1} of ${open.length}. close_tab closes it.`;
  return [text(findings.isBreaking ? `${where} switch_tab moves to the next.` : where)];
}

async function shownNow() {
  const shown = image(await shots.look(size));
  const notes = [
    ...(hasBlockedLink ? [text(LEFT_THE_APP)] : []),
    ...(requests.isBroken() ? [text(BROKEN)] : []),
    ...tabNote(),
  ];
  hasBlockedLink = false;
  return [...notes, shown];
}

type Point = { x: number; y: number };

async function pointTo({ x, y }: Point) {
  if (!film.isRecording()) {
    return;
  }
  await currentTab().evaluate(showPointer, POINTER);
  await aimPointer({
    size,
    moveMouse: () => currentTab().mouse.move(x, y),
    slideDrawing: () => currentTab().evaluate(slidePointer, { id: POINTER.id, x, y }),
  });
  await setTimeout(POINTER.travelMs);
}

async function press(at: Point) {
  if (size === SCREEN_SIZE.phone) {
    await currentTab().touchscreen.tap(at.x, at.y);
    return;
  }
  await currentTab().mouse.click(at.x, at.y);
}

async function doublePress(at: Point) {
  if (size === SCREEN_SIZE.phone) {
    await press(at);
    await press(at);
    return;
  }
  await currentTab().mouse.dblclick(at.x, at.y);
}

function focusedNow() {
  return currentTab().evaluate(() => {
    const focused = document.activeElement;
    if (!focused || focused === document.body) {
      return 'Nothing: the focus is on the page itself, not on a control.';
    }
    const labelled = focused.getAttribute('aria-labelledby');
    const named =
      focused.getAttribute('aria-label') ??
      (labelled ? document.getElementById(labelled.split(' ', 1)[0] ?? '')?.textContent : null) ??
      (focused as HTMLInputElement).labels?.[0]?.textContent ??
      focused.textContent;
    const kind = focused.getAttribute('role') ?? focused.tagName.toLowerCase();
    return `A ${kind} reading "${named.trim().slice(0, 100)}".`;
  });
}

const controls: BreakControls = {
  paste: async (value) => {
    await currentTab().keyboard.insertText(value);
    return shownNow();
  },
  doubleClick: async (at) => {
    await pointTo(at);
    await doublePress(at);
    return shownNow();
  },
  openTab: async () => {
    const opener = currentTab();
    const tab = await context.newPage();
    await tab.goto(opener.url()).catch(async (error: unknown) => {
      await tab.close();
      current = opener;
      throw error;
    });
    return shownNow();
  },
  switchTab: async () => {
    const open = context.pages();
    current = open[(open.indexOf(currentTab()) + 1) % open.length];
    const tab = currentTab();
    await tab.bringToFront();
    await tab.evaluate(sayTheTabCameBack);
    return shownNow();
  },
  breakRequests: async (breakage) => {
    await requests.breakRequests(breakage);
    return shownNow();
  },
  focused: async () => [text(await focusedNow()), ...(await shownNow())],
};

type KeepArguments = {
  screen: number;
  contents: Buffer;
  size: ScreenSize;
  extension: PictureType;
  isCut?: boolean;
};

function keep({ screen, contents, size: width, extension, isCut = false }: KeepArguments) {
  const taken = findings.kept.filter((picture) => picture.screen === screen).length;
  const file = `screen-${screen}-${width}-${taken + 1}.${extension}`;
  writeFileSync(path.join(outFolder, file), contents);
  findings.kept.push({ screen, size: width, file, isCut });
  writeReport();
  const cut = isCut ? ' It was too long, so it is cut short: only the start of what you recorded is in it.' : '';
  return [text(`Kept as picture ${findings.kept.length}, at ${width} width.${cut}`)];
}

let recordingScreen = 0;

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
      'Click or tap a point, in pixels from the top left of what you see. On a drop-down you are told its choices: pick one with choose. In a full test, until start_breaking, say in expecting where you expect the control to be and what you expect to happen.',
    input: clickInput,
    call: async ({ expecting, ...at }) => {
      checkExpectation({ brief, findings, expecting });
      await pointTo(at);
      const choices = await openDropDownAt(currentTab(), at);
      if (choices) {
        const words = choices.map(({ label, isChosen }) => (isChosen ? `${label} (chosen now)` : label));
        return [text(`A drop-down opened. Its choices: ${words.join(', ')}.`), ...(await shownNow())];
      }
      await press(at);
      return shownNow();
    },
  }),
  tool({
    name: 'choose',
    description: 'Pick a choice from the drop-down you just clicked, by its words.',
    input: chooseInput,
    call: async ({ option }) => {
      await chooseFromDropDown(currentTab(), option);
      return shownNow();
    },
  }),
  tool({
    name: 'type',
    description: 'Type text where the cursor is.',
    input: typeInput,
    call: async (input) => {
      await currentTab().keyboard.type(input.text);
      return shownNow();
    },
  }),
  tool({
    name: 'press',
    description: 'Press a key, such as Enter, Tab, Escape, ArrowDown, Backspace or Control+a.',
    input: pressInput,
    call: async ({ key }) => {
      await currentTab().keyboard.press(key);
      return shownNow();
    },
  }),
  tool({
    name: 'scroll',
    description: 'Scroll with the pointer at a point. A positive distance moves down the page.',
    input: scrollInput,
    call: async ({ x, y, distance }) => {
      await currentTab().mouse.move(x, y);
      await currentTab().mouse.wheel(0, distance);
      return shownNow();
    },
  }),
  tool({
    name: 'back',
    description: 'Press the browser Back button.',
    input: noInput,
    call: async () => {
      const tab = currentTab();
      await goBackInApp({
        appUrl,
        history: {
          canGoBack: () => tab.evaluate(() => navigation.canGoBack),
          goBack: () => tab.goBack(),
          goForward: () => tab.goForward(),
          url: () => tab.url(),
        },
      });
      return shownNow();
    },
  }),
  tool({
    name: 'close_tab',
    description: 'Close the tab you are on and return to the newest one left, as when a link opened a new tab.',
    input: noInput,
    call: async () => {
      if (context.pages().length < 2) {
        throw new Error('This is the only tab.');
      }
      await currentTab().close();
      current = undefined;
      return shownNow();
    },
  }),
  tool({
    name: 'reload',
    description: 'Reload the page.',
    input: noInput,
    call: async () => {
      await currentTab().reload();
      return shownNow();
    },
  }),
  tool({
    name: 'screen_size',
    description:
      'Change between "phone" and "computer" width. You stay signed in, and each tab is opened afresh, so anything open on a page closes and Back has nowhere to go. That is this tool, not the app.',
    input: screenSizeInput,
    call: async (input) => {
      if (film.isRecording()) {
        throw new Error('Not changed: call stop_recording first. A GIF has one width.');
      }
      if (requests.isOffline()) {
        throw new Error('Not changed: the browser is offline. Call mend_requests first.');
      }
      const previous = context;
      const open = previous.pages().map((tab) => tab.url());
      const place = previous.pages().indexOf(currentTab());
      context = await openContext(input.size, await previous.storageState());
      size = input.size;
      await previous.close();
      const addresses = addressesToReopen({ open, appUrl });
      for (const address of addresses) {
        const tab = await context.newPage();
        await tab.goto(address);
      }
      current = context.pages()[place];
      return shownNow();
    },
  }),
  tool({
    name: 'keep_picture',
    description:
      'Keep the screen as you were last shown it as a picture for the report, under a screen number from your list. You are told its picture number.',
    input: screenInput,
    call: ({ screen }) => {
      listed(brief.screens, screen, 'screen');
      const seen = shots.lastSeen();
      return Promise.resolve(keep({ screen, contents: seen.picture, size: seen.size, extension: PICTURE_TYPE.png }));
    },
  }),
  tool({
    name: 'wait',
    description: 'Wait, then see the screen. Use it when something is still loading or saving.',
    input: waitInput,
    call: async ({ seconds }) => {
      await setTimeout(seconds * 1000);
      return shownNow();
    },
  }),
  tool({
    name: 'start_recording',
    description:
      'Start recording a GIF of the screen, for a problem that can only be seen as something happens. Only what changes is kept, not the time you spend thinking. screen: its number from your list.',
    input: screenInput,
    call: async ({ screen }) => {
      listed(brief.screens, screen, 'screen');
      recordingScreen = screen;
      await film.start();
      return [text('Recording. Do the fewest steps that show it, then call stop_recording.')];
    },
  }),
  tool({
    name: 'stop_recording',
    description: 'Stop recording and keep the GIF. You are told its picture number.',
    input: noInput,
    call: async () => {
      const taken = await film.stop();
      const made = await gifWithin({
        shots: taken.shots,
        widths: GIF_WIDTHS[size],
        encode: (of) => gifOf(browser, of),
      });
      const isCut = taken.isCut || made.isCut;
      return keep({ screen: recordingScreen, contents: made.gif, size, extension: PICTURE_TYPE.gif, isCut });
    },
  }),
  tool({
    name: 'mend_requests',
    description: 'Make requests work again. Every tab is loaded afresh, so nothing is left over from the failure.',
    input: noInput,
    call: async () => {
      await requests.mend();
      for (const tab of context.pages()) {
        await tab.reload();
      }
      return shownNow();
    },
  }),
  ...breakTools({ screens: brief.screens, findings, isOffline: requests.isOffline, controls }),
  ...reportTools({
    brief,
    findings,
    checklist: readFileSync(CHECKLIST, 'utf8'),
    isBroken: requests.isBroken,
    onSaved: writeReport,
  }),
  tool({
    name: 'given_picture',
    description: 'See one of the pictures you were asked to check, with the step it goes with.',
    input: pictureInput,
    call: async ({ picture }) => {
      const wanted = listed(brief.pictures, picture, 'picture');
      const { contents, type } = await shownPicture({ file: wanted.file, pngOfSvg });
      findings.lookedAt.add(picture);
      return [text(`The step says: ${wanted.step}`), image(contents, type)];
    },
  }),
  tool({
    name: 'report_picture',
    description:
      'Report one checked picture: whether it shows what its step says, and what it shows. A ring or mark in it must be on the thing the step names. When it does not, also give sentence (the problem, in one plain sentence), size ("phone" or "computer", as the picture shows) and steps (how somebody signed in to a freshly set up app finds the picture and sees what is wrong).',
    input: reportPictureInput,
    call: async ({ picture, shows, problem }) => {
      const wanted = listed(brief.pictures, picture, 'picture');
      checkPictureReport({ findings, picture });
      if (problem) {
        const { contents, extension } = await shownPicture({ file: wanted.file, pngOfSvg });
        const file = `help-picture-${picture}${extension}`;
        writeFileSync(path.join(outFolder, file), contents);
        findings.pictures.set(picture, { shows, problem: { ...problem, file } });
      } else {
        findings.pictures.set(picture, { shows });
      }
      writeReport();
      return [text('Saved.')];
    },
  }),
];

const RECORDING_TOOLS = new Set<ToolName>(['start_recording', 'stop_recording']);

const filmed = tools.map((one) =>
  RECORDING_TOOLS.has(one.name) ? one : { ...one, call: (input: unknown) => film.during(() => one.call(input)) },
);

writeReport();
await serve({ tools: filmed, input: process.stdin, output: process.stdout });
await browser.close();
