import type { Page } from '@playwright/test';

type Point = { x: number; y: number };

export async function openDropDownAt(tab: Page, point: Point) {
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

export async function chooseFromDropDown(tab: Page, label: string) {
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
