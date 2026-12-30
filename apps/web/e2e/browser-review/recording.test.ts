import { beforeEach, describe, expect, it } from 'vitest';
import type { Shot } from '../gif-of-shots.ts';
import { gifWithin, recording } from './recording.ts';

let frame: string;
let time: number;

function recorded() {
  frame = 'the form';
  time = 0;
  return recording({
    take: () => Promise.resolve(Buffer.from(frame)),
    pause: () => Promise.resolve(),
    now: () => time,
  });
}

function change(screen: string, after: number) {
  return () => {
    time += after;
    frame = screen;
    return Promise.resolve();
  };
}

const framesIn = (shots: Shot[]) => shots.map(({ png }) => png.toString());

const delaysIn = (shots: Shot[]) => shots.slice(1).map((shot, index) => shot.at - (shots[index]?.at ?? 0));

describe('when two things change the screen while recording', () => {
  let shots: Shot[];

  beforeEach(async () => {
    const film = recorded();
    await film.start();
    await film.during(change('saving', 300));
    time += 60_000;
    await film.during(change('saved', 300));
    shots = film.stop();
  });

  it('keeps each screen once, with the last one held', () => {
    expect(framesIn(shots)).toEqual(['the form', 'saving', 'saved', 'saved']);
  });

  it('leaves out the time between them', () => {
    expect(Math.max(...delaysIn(shots))).toBeLessThan(3000);
  });
});

describe('when the screen stays still for a long time', () => {
  let shots: Shot[];

  beforeEach(async () => {
    const film = recorded();
    await film.start();
    await film.during(change('the form', 30_000));
    await film.during(change('saved', 100));
    shots = film.stop();
  });

  it('shortens the wait', () => {
    expect(Math.max(...delaysIn(shots))).toBeLessThan(3000);
  });
});

describe('when nothing is being recorded', () => {
  let answer: string;

  beforeEach(async () => {
    answer = await recorded().during(() => Promise.resolve('done'));
  });

  it('still does what was asked', () => {
    expect(answer).toBe('done');
  });
});

describe('when a recording is stopped before one was started', () => {
  let stop: () => unknown;

  beforeEach(() => {
    stop = recorded().stop;
  });

  it('refuses', () => {
    expect(stop).toThrow('start_recording first');
  });
});

const sizedByWidth = (widest: number) => Promise.resolve(Buffer.alloc(widest * 1000));

describe('when a GIF is too big at its widest', () => {
  let gif: Buffer;

  beforeEach(async () => {
    gif = await gifWithin({ widths: [1200, 800], encode: sizedByWidth });
  });

  it('is made narrower', () => {
    expect(gif.byteLength).toBe(800_000);
  });
});

describe('when a GIF is too big at every width', () => {
  let made: Promise<unknown>;

  beforeEach(() => {
    made = gifWithin({ widths: [1200], encode: sizedByWidth });
    made.catch(() => undefined);
  });

  it('refuses it', async () => {
    await expect(made).rejects.toThrow('Record fewer steps');
  });
});

describe('when a recording shows more than half a minute of changes', () => {
  let stop: () => unknown;

  beforeEach(async () => {
    const film = recorded();
    await film.start();
    for (let step = 0; step < 40; step += 1) {
      await film.during(change(`step ${step}`, 1000));
    }
    stop = film.stop;
  });

  it('refuses it, because nobody watches that long', () => {
    expect(stop).toThrow('Record fewer steps');
  });
});
