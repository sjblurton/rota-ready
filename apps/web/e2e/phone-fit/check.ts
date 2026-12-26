import { expect, type Page, type ViewportSize } from '@playwright/test';
import { waitForAnimations } from '../journey-page';

const minimumMainButtonHeight = 44;

type Phone = ViewportSize & { minimumHeight: number };

function misfitsIn({ width, height, minimumHeight }: Phone) {
  const tolerance = 0.5;
  const found: string[] = [];
  const pageWidth = Math.max(window.innerWidth, document.documentElement.scrollWidth);
  if (pageWidth > width + tolerance) {
    found.push(`the page is ${pageWidth} px wide on a ${width} px phone`);
  }

  const dialog = [...document.querySelectorAll('[role="dialog"], [role="alertdialog"]')].at(-1);
  const controls = (dialog ?? document.body).querySelectorAll(
    'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="tab"], [role="checkbox"], [role="radio"], [role="switch"], [role="menuitem"]',
  );

  function canScrollTo(control: Element) {
    for (let element = control.parentElement; element && element !== document.body; element = element.parentElement) {
      const style = getComputedStyle(element);
      if (/auto|scroll/.test(style.overflowY) && element.scrollHeight > element.clientHeight) {
        return true;
      }
      if (style.position === 'fixed') {
        return false;
      }
    }
    return document.documentElement.scrollHeight > height;
  }

  for (const control of controls) {
    const box = control.getBoundingClientRect();
    const unseen =
      !control.checkVisibility({ opacityProperty: true, visibilityProperty: true }) ||
      box.width <= 1 ||
      box.height <= 1 ||
      control.closest('[inert], [aria-hidden="true"]');
    if (unseen) {
      continue;
    }
    const name =
      control.getAttribute('aria-label') ??
      (control.textContent || control.getAttribute('name') || control.getAttribute('type') || '');
    const label = `${control.tagName.toLowerCase()} "${name.trim().slice(0, 60)}"`;
    const isPastASide = box.left < -tolerance || box.right > width + tolerance;
    const isPastTopOrBottom = box.top < -tolerance || box.bottom > height + tolerance;
    if (isPastASide || (isPastTopOrBottom && !canScrollTo(control))) {
      found.push(
        `${label} is off the screen at x ${Math.round(box.left)} to ${Math.round(box.right)}, y ${Math.round(box.top)} to ${Math.round(box.bottom)}`,
      );
    }
    const isMainButton =
      !control.matches('[data-variant="link"]') &&
      control.matches(
        '[data-slot="button"][data-variant="default"], [data-slot="button"][data-variant="destructive"], button[type="submit"], [data-slot$="-footer"] button, [data-slot$="-footer"] a',
      );
    if (isMainButton && box.height < minimumHeight - tolerance) {
      found.push(`${label} is a main button ${Math.round(box.height)} px high`);
    }
  }
  return found;
}

export async function expectFitsThePhone(page: Page) {
  const phone = page.viewportSize();
  if (!phone) {
    throw new Error('The page has no phone size');
  }
  await waitForAnimations(page.locator('body'));
  await expect.poll(() => page.evaluate(misfitsIn, { ...phone, minimumHeight: minimumMainButtonHeight })).toEqual([]);
}

function sidewaysMisfits(width: number) {
  const tolerance = 1;
  const found: string[] = [];
  const pageWidth = document.documentElement.scrollWidth;
  if (pageWidth > width + tolerance) {
    found.push(`the page is ${pageWidth} px wide on a ${width} px phone`);
  }

  const dialog = [...document.querySelectorAll('[role="dialog"], [role="alertdialog"]')].at(-1);
  const elements = (dialog ?? document.body).querySelectorAll('*');
  for (const element of elements) {
    const box = element.getBoundingClientRect();
    const unseen =
      !element.checkVisibility({ opacityProperty: true, visibilityProperty: true }) ||
      box.width <= 1 ||
      box.height <= 1 ||
      element.closest('[inert], [aria-hidden="true"], svg');
    if (unseen) {
      continue;
    }
    const style = getComputedStyle(element);
    const name = `${element.tagName.toLowerCase()} "${element.textContent.trim().slice(0, 60)}"`;
    if (box.left < -tolerance || box.right > width + tolerance) {
      found.push(`${name} is off the screen at x ${Math.round(box.left)} to ${Math.round(box.right)}`);
    }
    const isHidingOverflow = style.overflowX !== 'visible' && style.textOverflow !== 'ellipsis';
    if (isHidingOverflow && element.scrollWidth > element.clientWidth + tolerance) {
      found.push(`${name} cuts off ${element.scrollWidth - element.clientWidth} px`);
    }
  }
  return found;
}

export async function expectNothingCutOffSideways(page: Page) {
  const phone = page.viewportSize();
  if (!phone) {
    throw new Error('The page has no phone size');
  }
  await waitForAnimations(page.locator('body'));
  await expect.poll(() => page.evaluate(sidewaysMisfits, phone.width)).toEqual([]);
}
