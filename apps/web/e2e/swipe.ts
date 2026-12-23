import type { Page } from '@playwright/test';

export interface Point {
  x: number;
  y: number;
}

export async function dragFinger(page: Page, { from, to }: { from: Point; to: Point }) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
  const steps = 6;
  for (let step = 1; step <= steps; step += 1) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: from.x + ((to.x - from.x) * step) / steps, y: from.y + ((to.y - from.y) * step) / steps }],
    });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

export async function centreOf(target: ReturnType<Page['locator']>) {
  const box = await target.boundingBox();
  if (!box) {
    throw new Error('Nothing to swipe on');
  }
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

export async function swipeAcross(page: Page, { from, sideways }: { from: Point; sideways: number }) {
  await dragFinger(page, { from, to: { x: from.x + sideways, y: from.y + 4 } });
}
