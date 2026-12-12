import { expect, test, type Locator, type Page } from '@playwright/test';
import { addDays, ASK_QUESTION_MAX_LENGTH } from '@rota-ready/shared';
import en from '../src/i18n/locales/en.json' with { type: 'json' };
import { pseudoLocalise } from '../src/i18n/pseudo';
import { STUB_ANSWER_CHUNKS } from './anthropic-stub';
import { openJourneyPage, screenshotStep } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  publishWeek,
  putVenueOnPlan,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Rose & Crown';

function spokenBy(askPanel: Locator) {
  return askPanel.locator('[aria-live="polite"]');
}

async function textLeftInPlainEnglish(root: Locator): Promise<string[]> {
  return root.evaluate((element) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const texts: string[] = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent?.trim();
      if (text) texts.push(text);
    }
    return texts.filter((text) => !/^\[.*\]$/s.test(text));
  });
}

const pseudo = pseudoLocalise(en);

test.describe.serial('Ask about this week', () => {
  let page: Page;
  let owner: Owner;
  let venueId: string;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    venueId = venue.id;
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    const plannedWeek = addDays(await thisWeekShownTo(page, venue.id), 14);
    const floor = await addRole(owner, venue.id, 'Floor');
    const sam = await addStaffMember(owner, venue.id, {
      name: 'Sam Jones',
      roleId: floor.id,
      email: 'sam@example.com',
    });
    await addShift(owner, venue, {
      staffMemberId: sam.id,
      date: addDays(plannedWeek, 6),
      startTime: '20:00',
      endTime: '02:00',
    });
    await publishWeek(owner, venue.id, plannedWeek);
    await page.goto(`/venues/${venue.id}/rota/${plannedWeek}`);
    await expect(page.getByRole('tabpanel').getByText('Published', { exact: true })).toBeVisible();
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, browserName, testInfo);
  });

  test('shows no Ask about this week panel while the Venue is on Free', async () => {
    await expect(page.getByRole('region', { name: 'Ask about this week' })).toHaveCount(0);
  });

  test('shows Ask about this week once the Venue is on Preview', async () => {
    await putVenueOnPlan(venueId, 'preview');
    await page.reload();
    await expect(page.getByRole('region', { name: 'Ask about this week' })).toBeVisible();
  });

  test('streams the answer to a question about the Week, announcing "Answering…" and then the answer', async () => {
    const panel = page.getByRole('region', { name: 'Ask about this week' });
    const answer = STUB_ANSWER_CHUNKS.join('');
    await panel.getByLabel('Your question').fill('Who has the most hours this week?');
    await panel.getByLabel('Your question').press('Enter');
    await expect(spokenBy(panel)).toHaveText('Answering…');
    await expect(panel.getByRole('region', { name: 'Answer' })).toHaveAttribute('aria-busy', 'true');
    await expect(panel.getByRole('region', { name: 'Answer' })).toContainText(STUB_ANSWER_CHUNKS[0] ?? '');
    await expect(panel.getByRole('region', { name: 'Answer' })).not.toContainText(STUB_ANSWER_CHUNKS.at(-1) ?? '');
    await expect(spokenBy(panel)).toHaveText(answer);
    await expect(panel.getByRole('region', { name: 'Answer' })).toHaveAttribute('aria-busy', 'false');
    await expect(panel.getByRole('region', { name: 'Answer' })).toContainText(answer);
  });

  test('stops an answer partway through, keeping the partial text and announcing "Stopped"', async () => {
    const panel = page.getByRole('region', { name: 'Ask about this week' });
    const answer = panel.getByRole('region', { name: 'Answer' });
    const [firstChunk = '', secondChunk = ''] = STUB_ANSWER_CHUNKS;
    await panel.getByLabel('Your question').fill('Who works on Saturday?');
    await panel.getByLabel('Your question').press('Enter');
    await expect(answer).toContainText(firstChunk);
    await expect(panel.getByRole('button', { name: 'Ask' })).toBeDisabled();
    await panel.getByRole('button', { name: 'Stop' }).click();
    await expect(spokenBy(panel)).toHaveText('Stopped');
    await expect(answer).toHaveAttribute('aria-busy', 'false');
    await expect(answer).toContainText(`${firstChunk}Stopped`);
    await expect(answer).not.toContainText(secondChunk);
    await expect(panel.getByLabel('Your question')).toBeFocused();
    await expect(panel.getByRole('button', { name: 'Ask' })).toBeEnabled();
    await expect(panel.getByRole('button', { name: 'Stop' })).toHaveCount(0);
  });

  test('refuses an empty or too-long question with a translated message, sending nothing', async () => {
    const panel = page.getByRole('region', { name: 'Ask about this week' });
    let askRequests = 0;
    await page.route('**/ask', (route) => {
      askRequests += 1;
      return route.continue();
    });
    await panel.getByLabel('Your question').fill('   ');
    await panel.getByRole('button', { name: 'Ask' }).click();
    await expect(panel.getByText('This field is required.')).toBeVisible();
    await panel.getByLabel('Your question').fill('a'.repeat(ASK_QUESTION_MAX_LENGTH + 1));
    await panel.getByRole('button', { name: 'Ask' }).click();
    await expect(panel.getByText(`Use ${ASK_QUESTION_MAX_LENGTH} characters or fewer.`)).toBeVisible();
    await page.unroute('**/ask');
    expect(askRequests).toBe(0);
  });

  test('shows a translated message with no Retry when Ask about this week is unavailable', async () => {
    const panel = page.getByRole('region', { name: 'Ask about this week' });
    await page.route('**/ask', (route) => route.fulfill({ status: 503, json: { code: 'ask_unavailable' } }));
    await panel.getByLabel('Your question').fill('Who works on Saturday?');
    await panel.getByRole('button', { name: 'Ask' }).click();
    await expect(spokenBy(panel)).toHaveText("Ask about this week isn't available right now. Please try again later.");
    await expect(panel.getByRole('button', { name: 'Retry' })).toHaveCount(0);
    await page.unroute('**/ask');
  });

  test('asks the Owner to wait, with no Retry, after too many questions', async () => {
    const panel = page.getByRole('region', { name: 'Ask about this week' });
    const waitMessage = "You've asked a lot of questions recently. Please wait a while, then ask again.";
    await page.route('**/ask', (route) => route.fulfill({ status: 429, json: { code: 'ask_rate_limited' } }));
    await panel.getByLabel('Your question').fill('Who works on Saturday?');
    await panel.getByRole('button', { name: 'Ask' }).click();
    await expect(spokenBy(panel)).toHaveText(waitMessage);
    await expect(panel.getByRole('paragraph').filter({ hasText: waitMessage })).toBeVisible();
    await expect(panel.getByRole('button', { name: 'Retry' })).toHaveCount(0);
    await page.unroute('**/ask');
  });

  test('keeps the partial text and offers Retry when the answer fails partway through', async () => {
    const panel = page.getByRole('region', { name: 'Ask about this week' });
    const [firstChunk = ''] = STUB_ANSWER_CHUNKS;
    await page.route('**/ask', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'text/event-stream',
        body: `event: delta\ndata: ${JSON.stringify({ text: firstChunk })}\n\nevent: error\ndata: {"code":"ask_failed"}\n\n`,
      }),
    );
    await panel.getByLabel('Your question').fill('Who works on Saturday?');
    await panel.getByRole('button', { name: 'Ask' }).click();
    await expect(spokenBy(panel)).toHaveText(
      'The answer stopped because something went wrong. Please try asking again.',
    );
    await expect(panel.getByRole('region', { name: 'Answer' })).toContainText(firstChunk);
    await page.unroute('**/ask');
  });

  test('asks the same question again with Retry, and streams the whole answer', async () => {
    const panel = page.getByRole('region', { name: 'Ask about this week' });
    const askRequest = page.waitForRequest('**/ask');
    await panel.getByLabel('Your question').fill('Something else');
    await panel.getByRole('button', { name: 'Retry' }).click();
    expect((await askRequest).postDataJSON()).toEqual({ question: 'Who works on Saturday?' });
    await expect(spokenBy(panel)).toHaveText(STUB_ANSWER_CHUNKS.join(''));
    await expect(panel.getByRole('button', { name: 'Retry' })).toHaveCount(0);
  });

  test.describe('by keyboard alone', () => {
    function panel() {
      return page.getByRole('region', { name: 'Ask about this week' });
    }

    test('keeps focus in the question box after sending with the Ask button', async () => {
      await panel().getByLabel('Your question').focus();
      await page.keyboard.press('ControlOrMeta+A');
      await page.keyboard.type('Who works on Saturday?');
      await page.keyboard.press('Tab');
      await expect(panel().getByRole('button', { name: 'Ask' })).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(spokenBy(panel())).toHaveText('Answering…');
      await expect(panel().getByLabel('Your question')).toBeFocused();
    });

    test('reaches Stop with Tab and stops the answer with Enter, back in the question box', async () => {
      await page.keyboard.press('Tab');
      await expect(panel().getByRole('button', { name: 'Stop' })).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(spokenBy(panel())).toHaveText('Stopped');
      await expect(panel().getByLabel('Your question')).toBeFocused();
    });

    test('reaches Retry with Tab after an error and asks again, back in the question box', async () => {
      await page.route('**/ask', (route) =>
        route.fulfill({
          status: 200,
          contentType: 'text/event-stream',
          body: 'event: error\ndata: {"code":"ask_failed"}\n\n',
        }),
      );
      await page.keyboard.press('Enter');
      await expect(panel().getByRole('button', { name: 'Retry' })).toBeVisible();
      await page.unroute('**/ask');
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      await expect(panel().getByRole('button', { name: 'Retry' })).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(spokenBy(panel())).toHaveText('Answering…');
      await expect(panel().getByLabel('Your question')).toBeFocused();
    });

    test('moves focus from Stop to the question box when the answer finishes', async () => {
      await page.keyboard.press('Tab');
      await expect(panel().getByRole('button', { name: 'Stop' })).toBeFocused();
      await expect(panel().getByRole('region', { name: 'Answer' })).toContainText(
        STUB_ANSWER_CHUNKS.slice(0, 2).join(''),
      );
      await expect(panel().getByRole('button', { name: 'Stop' })).toBeFocused();
      await expect(spokenBy(panel())).toHaveText(STUB_ANSWER_CHUNKS.join(''));
      await expect(panel().getByLabel('Your question')).toBeFocused();
    });
  });

  test('runs no animation in the panel while an answer streams, with reduced motion on', async () => {
    const panel = page.getByRole('region', { name: 'Ask about this week' });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await panel.getByLabel('Your question').fill('Who works on Saturday?');
    await panel.getByLabel('Your question').press('Enter');
    await expect(panel.getByRole('region', { name: 'Answer' })).toContainText(STUB_ANSWER_CHUNKS[0] ?? '');
    try {
      const keyframeAnimations = await panel.evaluate(
        (element) =>
          element.getAnimations({ subtree: true }).filter((animation) => animation instanceof CSSAnimation).length,
      );
      await expect(spokenBy(panel)).toHaveText(STUB_ANSWER_CHUNKS.join(''));
      expect(keyframeAnimations).toBe(0);
    } finally {
      await page.emulateMedia({ reducedMotion: null });
    }
  });

  test.describe('with ?lng=pseudo', () => {
    function panel() {
      return page.getByRole('region', { name: pseudo.rota.ask.title });
    }

    async function panelTextInPlainEnglishBesidesTheAnswer() {
      const answer = STUB_ANSWER_CHUNKS.join('');
      return (await textLeftInPlainEnglish(panel())).filter((text) => !answer.includes(text));
    }

    async function askWithTheApiRefusing(code: string) {
      await page.route('**/ask', (route) =>
        code === 'ask_failed'
          ? route.fulfill({
              status: 200,
              contentType: 'text/event-stream',
              body: `event: error\ndata: {"code":"${code}"}\n\n`,
            })
          : route.fulfill({ status: code === 'ask_rate_limited' ? 429 : 503, json: { code } }),
      );
      await page.keyboard.press('Enter');
    }

    test.afterEach(async () => {
      await page.unroute('**/ask');
    });

    test('shows the idle panel as pseudo-text', async () => {
      const pseudoUrl = new URL(page.url());
      pseudoUrl.searchParams.set('lng', 'pseudo');
      await page.goto(pseudoUrl.toString());
      await expect(panel()).toBeVisible();
      expect(await panelTextInPlainEnglishBesidesTheAnswer()).toEqual([]);
    });

    test('shows the streaming panel as pseudo-text, apart from the answer', async () => {
      await panel().getByLabel(pseudo.rota.ask.question).fill('Who works on Saturday?');
      await panel().getByLabel(pseudo.rota.ask.question).press('Enter');
      await expect(spokenBy(panel())).toHaveText(pseudo.rota.ask.answering);
      await expect(panel().getByRole('button', { name: pseudo.rota.ask.stop })).toBeVisible();
      await expect(panel().getByRole('region', { name: pseudo.rota.ask.answer })).toContainText(
        STUB_ANSWER_CHUNKS[0] ?? '',
      );
      expect(await panelTextInPlainEnglishBesidesTheAnswer()).toEqual([]);
    });

    test('shows the stopped panel as pseudo-text, apart from the answer', async () => {
      await panel().getByRole('button', { name: pseudo.rota.ask.stop }).press('Enter');
      await expect(spokenBy(panel())).toHaveText(pseudo.rota.ask.stopped);
      expect(await panelTextInPlainEnglishBesidesTheAnswer()).toEqual([]);
    });

    test('shows the finished panel as pseudo-text, apart from the answer', async () => {
      await page.keyboard.press('Enter');
      await expect(spokenBy(panel())).toHaveText(STUB_ANSWER_CHUNKS.join(''));
      expect(await panelTextInPlainEnglishBesidesTheAnswer()).toEqual([]);
    });

    test('shows an error partway through, with Retry, as pseudo-text', async () => {
      await askWithTheApiRefusing('ask_failed');
      await expect(spokenBy(panel())).toHaveText(pseudo.errors.askFailed);
      await expect(panel().getByRole('button', { name: pseudo.rota.ask.retry })).toBeVisible();
      expect(await panelTextInPlainEnglishBesidesTheAnswer()).toEqual([]);
    });

    test('shows the rate-limited panel as pseudo-text', async () => {
      await askWithTheApiRefusing('ask_rate_limited');
      await expect(spokenBy(panel())).toHaveText(pseudo.errors.askRateLimited);
      expect(await panelTextInPlainEnglishBesidesTheAnswer()).toEqual([]);
    });

    test('shows the unavailable panel as pseudo-text', async () => {
      await askWithTheApiRefusing('ask_unavailable');
      await expect(spokenBy(panel())).toHaveText(pseudo.errors.askUnavailable);
      expect(await panelTextInPlainEnglishBesidesTheAnswer()).toEqual([]);
    });

    test('shows a question form error as pseudo-text', async () => {
      await panel().getByLabel(pseudo.rota.ask.question).fill('');
      await page.keyboard.press('Enter');
      await expect(panel().getByText(pseudo.validation.required)).toBeVisible();
      expect(await panelTextInPlainEnglishBesidesTheAnswer()).toEqual([]);
    });

    test.afterAll(async () => {
      const englishUrl = new URL(page.url());
      englishUrl.searchParams.delete('lng');
      await page.goto(englishUrl.toString());
    });
  });
});
