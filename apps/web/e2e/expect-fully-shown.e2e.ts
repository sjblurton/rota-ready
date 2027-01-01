import { expect, test } from '@playwright/test';
import { expectFullyShown, waitForAnimations } from './journey-page';

const SAVE = '<button>Save</button>';

test.describe.serial('when something grows above the button after the first scroll', () => {
  test.beforeEach(async ({ page }) => {
    await page.setContent(`<div id="above" style="height: 1000px"></div>${SAVE}<div style="height: 2000px"></div>`);
    await page.evaluate(() => {
      addEventListener('scroll', () => document.querySelector('#above')?.setAttribute('style', 'height: 2000px'), {
        once: true,
      });
    });
  });

  test('scrolls to the button again', async ({ page }) => {
    await expectFullyShown(page.getByRole('button', { name: 'Save' }));
    await expect(page.getByRole('button', { name: 'Save' })).toBeInViewport({ ratio: 0.99 });
  });
});

test.describe.serial('when the section holding the button is still opening', () => {
  test.beforeEach(async ({ page }) => {
    await page.setContent(`
      <style>@keyframes open { from { height: 40px } to { height: 600px } }</style>
      <div style="height: 1000px"></div>
      <div style="overflow: hidden; animation: open 1s linear">
        <div style="height: 570px"></div>${SAVE}
      </div>
      <div style="height: 2000px"></div>`);
  });

  test('leaves the button on the screen once the section has opened', async ({ page }) => {
    await expectFullyShown(page.getByRole('button', { name: 'Save' }));
    await waitForAnimations(page.locator('body'));
    await expect(page.getByRole('button', { name: 'Save' })).toBeInViewport({ ratio: 0.99 });
  });
});

test.describe.serial('when the button is wider than the screen', () => {
  test.beforeEach(async ({ page }) => {
    await page.setContent('<button style="width: calc(100vw + 40px)">Save</button>');
  });

  test('fails, saying the button is not fully shown', async ({ page }) => {
    await expect(expectFullyShown(page.getByRole('button', { name: 'Save' }))).rejects.toThrow(
      "getByRole('button', { name: 'Save' }) is not fully shown",
    );
  });
});
