import type { Locator } from '@playwright/test';

export function shiftWarnings(form: Locator) {
  return form.locator('[data-shift-warnings]');
}

export async function openShiftWarnings(form: Locator) {
  await shiftWarnings(form).getByRole('button', { expanded: false }).click();
}
