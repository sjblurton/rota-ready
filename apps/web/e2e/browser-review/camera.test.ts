import { beforeEach, describe, expect, it } from 'vitest';
import { camera } from './camera.ts';
import { SCREEN_SIZE } from './report.ts';

let frame: string;

function pointedAt(screen: string) {
  frame = screen;
  return camera({ take: () => Promise.resolve(Buffer.from(frame)), pause: () => Promise.resolve() });
}

describe('when a message goes before the reviewer keeps the picture', () => {
  let kept: string;

  beforeEach(async () => {
    const seen = pointedAt('the Rota with a message');
    await seen.look(SCREEN_SIZE.computer);
    frame = 'the Rota';
    kept = seen.lastSeen().picture.toString();
  });

  it('keeps what the reviewer was shown', () => {
    expect(kept).toBe('the Rota with a message');
  });
});

describe('when the width changes without the reviewer being shown', () => {
  let size: string;

  beforeEach(async () => {
    const seen = pointedAt('the Rota');
    await seen.look(SCREEN_SIZE.computer);
    size = seen.lastSeen().size;
  });

  it('keeps the width the picture was taken at', () => {
    expect(size).toBe(SCREEN_SIZE.computer);
  });
});

describe('when the screen is still changing', () => {
  let shown: string;

  beforeEach(async () => {
    const frames = ['loading', 'half drawn', 'drawn', 'drawn'];
    const seen = camera({
      take: () => Promise.resolve(Buffer.from(frames.shift() ?? 'later')),
      pause: () => Promise.resolve(),
    });
    shown = (await seen.look(SCREEN_SIZE.computer)).toString();
  });

  it('waits for two looks to match', () => {
    expect(shown).toBe('drawn');
  });
});

describe('when nothing has been looked at', () => {
  let keep: () => unknown;

  beforeEach(() => {
    keep = pointedAt('the Rota').lastSeen;
  });

  it('refuses to keep a picture', () => {
    expect(keep).toThrow('Look at the screen first');
  });
});
