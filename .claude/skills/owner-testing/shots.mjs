import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

const repositoryRoot = path.resolve(import.meta.dirname, '../../..');
const playwrightPath = createRequire(import.meta.url).resolve('@playwright/test', {
  paths: [path.join(repositoryRoot, 'apps/web')],
});
const playwright = await import(pathToFileURL(playwrightPath).href);
const { chromium } = playwright.default ?? playwright;

const usage = String.raw`Usage: node .claude/skills/owner-testing/shots.mjs <plan.json>

plan.json:
{
  "baseUrl": "http://localhost:5173",
  "out": "/absolute/folder/for/pngs",
  "login": { "email": "owner@example.test", "passwordFile": "/absolute/notes.md", "passwordPattern": "Test password: (\\S+)" },
  "shots": [
    {
      "file": "1-what-it-shows.png",
      "path": "/venues/<id>/rota/2026-12-14",
      "phone": false,
      "loggedOut": false,
      "steps": [
        { "click": "Add Shift for Ben, Sun 20 Dec" },
        { "select": ["Start", "12:00"] },
        { "check": "Until close" },
        { "fill": ["Reason (optional)", "Dentist"] },
        { "waitForText": "Ends at" },
        { "scrollToText": "Removed Shifts" }
      ],
      "capture": "page | full | dialog | row:<text in the row>"
    }
  ]
}

login is optional. Staff Link shots set "loggedOut": true. The password is read from passwordFile with passwordPattern and never printed.`;

function readPassword(login) {
  const match = fs.readFileSync(login.passwordFile, 'utf8').match(new RegExp(login.passwordPattern));
  if (!match) {
    throw new Error(`passwordPattern matched nothing in ${login.passwordFile}`);
  }
  return match[1];
}

async function logIn(page, baseUrl, login) {
  await page.goto(`${baseUrl}/login`);
  await page.getByLabel('Email').fill(login.email);
  await page.getByLabel('Password').fill(readPassword(login));
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 20_000 });
}

function scope(page) {
  return page.getByRole('dialog').or(page.getByRole('alertdialog')).last();
}

async function runStep(page, step) {
  const isDialogOpen = (await scope(page).count()) > 0;
  const within = isDialogOpen ? scope(page) : page;
  if (step.click) {
    await within.getByRole('button', { name: step.click, exact: true }).first().click();
  }
  if (step.select) {
    await within.getByLabel(step.select[0], { exact: true }).selectOption(step.select[1]);
  }
  if (step.check) {
    await within.getByRole('checkbox', { name: step.check }).click();
  }
  if (step.fill) {
    await within.getByLabel(step.fill[0], { exact: true }).fill(step.fill[1]);
  }
  if (step.waitForText) {
    await page.getByText(step.waitForText).first().waitFor({ timeout: 20_000 });
  }
  if (step.scrollToText) {
    await page
      .getByText(step.scrollToText)
      .first()
      .evaluate((element) => element.scrollIntoView({ block: 'center' }));
  }
  await page.waitForTimeout(300);
}

async function capture(page, shot, file) {
  const kind = shot.capture ?? 'page';
  if (kind === 'dialog') {
    return scope(page).screenshot({ path: file });
  }
  if (kind === 'full') {
    return page.screenshot({ path: file, fullPage: true });
  }
  if (kind.startsWith('row:')) {
    const row = page.getByRole('row', { name: new RegExp(kind.slice(4)) }).first();
    await row.scrollIntoViewIfNeeded();
    return row.screenshot({ path: file });
  }
  return page.screenshot({ path: file });
}

async function main() {
  const planFile = process.argv[2];
  if (!planFile) {
    process.stdout.write(`${usage}\n`);
    process.exit(1);
  }
  const plan = JSON.parse(fs.readFileSync(planFile, 'utf8'));
  const baseUrl = plan.baseUrl ?? 'http://localhost:5173';
  fs.mkdirSync(plan.out, { recursive: true });
  const browser = await chromium.launch();
  const owner = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  if (plan.login) {
    await logIn(await owner.newPage(), baseUrl, plan.login);
  }
  for (const shot of plan.shots) {
    const context = shot.loggedOut
      ? await browser.newContext({ viewport: shot.phone ? { width: 390, height: 844 } : { width: 1440, height: 900 } })
      : owner;
    const page = await context.newPage();
    if (shot.phone && !shot.loggedOut) {
      await page.setViewportSize({ width: 390, height: 844 });
    }
    await page.goto(baseUrl + shot.path);
    await page.waitForLoadState('networkidle');
    const steps = shot.steps ?? [];
    for (const step of steps) {
      await runStep(page, step);
    }
    const file = path.join(plan.out, shot.file);
    await capture(page, shot, file);
    process.stdout.write(`saved ${file}\n`);
    await page.close();
  }
  await browser.close();
}

try {
  await main();
} catch (error) {
  process.stderr.write(`${error.message}\n`);
  process.exit(1);
}
