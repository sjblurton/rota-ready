import { execFileSync } from 'node:child_process';
import { expect, type Browser, type BrowserContextOptions, type Locator, type Page } from '@playwright/test';
import { weekStartOf } from '@rota-ready/shared';

const SEEDED_OWNER = { email: 'dev@seeded.com', password: 'seeded' };
const SEEDED_VENUE = 'The Red Lion';
const TIME_ZONE = 'Europe/London';
const RING_COLOUR = '#7c3aed';
const RING_GAP = 6;
const BADGE_SIZE = 26;

export type Padding = { x: number; y: number };

function fixedNow() {
  const now = new Date(process.env.FIXED_NOW ?? '');
  if (Number.isNaN(now.getTime())) {
    throw new TypeError('Run this from playwright.screens.config.ts, which sets FIXED_NOW');
  }
  return now;
}

export const thisWeek = weekStartOf(fixedNow(), TIME_ZONE);

export async function openSeededVenue(browser: Browser, options: BrowserContextOptions = {}) {
  execFileSync('pnpm', ['--filter', '@rota-ready/api', 'db:seed'], { stdio: 'inherit' });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2, ...options });
  await page.clock.setFixedTime(fixedNow());
  await page.goto('/login');
  await page.getByLabel('Email').fill(SEEDED_OWNER.email);
  await page.getByLabel('Password').fill(SEEDED_OWNER.password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(SEEDED_VENUE, { timeout: 15_000 });
  const venueId = /\/venues\/([^/]+)/.exec(new URL(page.url()).pathname)?.[1];
  if (!venueId) {
    throw new Error(`Expected a Venue's page, not ${page.url()}`);
  }
  return { page, venueId };
}

async function boxAround(targets: Locator[]) {
  const [first] = targets;
  await first?.scrollIntoViewIfNeeded();
  const boxes = await Promise.all(targets.map((target) => target.boundingBox()));
  const found = boxes.flatMap((box) => box ?? []);
  if (found.length !== targets.length) {
    throw new Error('A help screenshot target is not on the screen');
  }
  const left = Math.min(...found.map((box) => box.x));
  const top = Math.min(...found.map((box) => box.y));
  const right = Math.max(...found.map((box) => box.x + box.width));
  const bottom = Math.max(...found.map((box) => box.y + box.height));
  return { x: left, y: top, width: right - left, height: bottom - top };
}

type Box = { x: number; y: number; width: number; height: number };

type DrawRingArguments = {
  box: Box;
  stepNumber: number;
  position?: 'fixed' | 'absolute';
  badgeOnTop?: boolean;
  keepBadgeOnScreen?: boolean;
};

async function drawRing(
  page: Page,
  { box, stepNumber, position = 'fixed', badgeOnTop = false, keepBadgeOnScreen = false }: DrawRingArguments,
) {
  await page.evaluate(
    ({
      box: ringBox,
      stepNumber: number,
      colour,
      gap,
      badgeSize,
      position: ringPosition,
      badgeOnTop: separateBadge,
      keepBadgeOnScreen: onScreen,
    }) => {
      const ring = document.createElement('div');
      ring.dataset.helpRing = 'true';
      Object.assign(ring.style, {
        position: ringPosition,
        left: `${ringBox.x - gap + (ringPosition === 'absolute' ? window.scrollX : 0)}px`,
        top: `${ringBox.y - gap + (ringPosition === 'absolute' ? window.scrollY : 0)}px`,
        width: `${ringBox.width + gap * 2}px`,
        height: `${ringBox.height + gap * 2}px`,
        boxSizing: 'border-box',
        border: `3px solid ${colour}`,
        borderRadius: '10px',
        pointerEvents: 'none',
        zIndex: '2147483647',
      });
      const badgeLeft = -badgeSize / 2 - 3;
      const badge = document.createElement('div');
      badge.textContent = String(number);
      Object.assign(badge.style, {
        position: 'absolute',
        left: `${onScreen ? Math.max(badgeLeft, gap - ringBox.x) : badgeLeft}px`,
        top: `${-badgeSize / 2 - 3}px`,
        width: `${badgeSize}px`,
        height: `${badgeSize}px`,
        borderRadius: '50%',
        background: colour,
        color: 'white',
        font: '700 15px/1 system-ui, sans-serif',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      });
      if (!separateBadge) {
        ring.append(badge);
        document.body.append(ring);
        return;
      }
      const ringLeft = ringBox.x - gap + window.scrollX;
      const ringTop = ringBox.y - gap + window.scrollY;
      const badgeHolder = document.createElement('div');
      badgeHolder.dataset.helpRing = 'true';
      Object.assign(badgeHolder.style, {
        position: 'absolute',
        left: `${ringLeft}px`,
        top: `${ringTop}px`,
        pointerEvents: 'none',
        zIndex: '2147483647',
      });
      badgeHolder.append(badge);
      ring.style.zIndex = '2147483646';
      document.body.append(ring, badgeHolder);
    },
    {
      box,
      stepNumber,
      colour: RING_COLOUR,
      gap: RING_GAP,
      badgeSize: BADGE_SIZE,
      position,
      badgeOnTop,
      keepBadgeOnScreen,
    },
  );
}

function clipAround(page: Page, box: Box, padding: Padding) {
  const viewport = page.viewportSize();
  if (!viewport) {
    throw new Error('The page has no viewport');
  }
  const x = Math.max(0, box.x - padding.x);
  const y = Math.max(0, box.y - padding.y);
  return {
    x,
    y,
    width: Math.min(viewport.width - x, box.x + box.width + padding.x - x),
    height: Math.min(viewport.height - y, box.y + box.height + padding.y - y),
  };
}

async function removeRings(page: Page) {
  await page.locator('[data-help-ring]').evaluateAll((rings) => {
    for (const ring of rings) {
      ring.remove();
    }
  });
}

type PictureNameArguments = { task: string; layout: 'phone' | undefined };

function pictureName(name: string, { task, layout }: PictureNameArguments) {
  return ['help', task, layout ? `${task}-${layout}-${name}.png` : `${task}-${name}.png`];
}

type ExpectHelpOverviewArguments = {
  task: string;
  layout?: 'phone';
  steps: { stepNumber: number; target: Locator }[];
  fullPage?: boolean;
};

export async function expectHelpOverview(
  page: Page,
  { task, layout, steps, fullPage = true }: ExpectHelpOverviewArguments,
) {
  await page.mouse.move(0, 0);
  await page.evaluate(() => document.fonts.ready);
  for (const { stepNumber, target } of steps) {
    const box = await boxAround([target]);
    await drawRing(page, {
      box,
      stepNumber,
      position: 'absolute',
      badgeOnTop: true,
      keepBadgeOnScreen: layout === 'phone',
    });
  }
  await expect(page).toHaveScreenshot(pictureName('overview', { task, layout }), { fullPage, scale: 'device' });
  await removeRings(page);
}

type ExpectHelpScreenshotArguments = {
  task: string;
  layout?: 'phone';
  stepNumber: number;
  targets: Locator[];
  padding: Padding;
};

export async function expectHelpScreenshot(
  page: Page,
  { task, layout, stepNumber, targets, padding }: ExpectHelpScreenshotArguments,
) {
  await page.mouse.move(0, 0);
  await page.evaluate(() => document.fonts.ready);
  const box = await boxAround(targets);
  await drawRing(page, { box, stepNumber, keepBadgeOnScreen: layout === 'phone' });
  await expect(page).toHaveScreenshot(pictureName(`step-${stepNumber}`, { task, layout }), {
    clip: clipAround(page, box, padding),
    scale: 'device',
  });
  await removeRings(page);
}
