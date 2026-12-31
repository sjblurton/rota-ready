import { beforeEach, describe, expect, it } from 'vitest';
import { goBackInApp } from './back.ts';

const appUrl = 'http://localhost:4000';
let happened: string[];

type PressBackArguments = { canGoBack: boolean; landsOn: string };

function pressBack({ canGoBack, landsOn }: PressBackArguments) {
  happened = [];
  const asked = goBackInApp({
    appUrl,
    history: {
      canGoBack: () => Promise.resolve(canGoBack),
      goBack: () => Promise.resolve(void happened.push('back')),
      goForward: () => Promise.resolve(void happened.push('forward')),
      url: () => landsOn,
    },
  });
  asked.catch(() => undefined);
  return asked;
}

describe('when there is a page to go back to', () => {
  beforeEach(async () => {
    await pressBack({ canGoBack: true, landsOn: `${appUrl}/staff` });
  });

  it('goes back', () => {
    expect(happened).toEqual(['back']);
  });
});

describe('when the browser has nowhere to go back to', () => {
  let asked: Promise<unknown>;

  beforeEach(async () => {
    asked = pressBack({ canGoBack: false, landsOn: `${appUrl}/staff` });
    await asked.catch(() => undefined);
  });

  it('refuses', async () => {
    await expect(asked).rejects.toThrow('nothing to go back to');
  });

  it('leaves the page as it is', () => {
    expect(happened).toEqual([]);
  });
});

describe('when going back leaves the app', () => {
  let asked: Promise<unknown>;

  beforeEach(async () => {
    asked = pressBack({ canGoBack: true, landsOn: 'about:blank' });
    await asked.catch(() => undefined);
  });

  it('refuses', async () => {
    await expect(asked).rejects.toThrow('nothing to go back to');
  });

  it('returns to the app', () => {
    expect(happened).toEqual(['back', 'forward']);
  });
});
