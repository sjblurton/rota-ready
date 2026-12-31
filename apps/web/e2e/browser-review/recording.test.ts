import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Shot } from '../gif-of-shots.ts';
import { gifWithin, recording } from './recording.ts';

let frame: string;
let time: number;
let onPause: (() => void) | undefined;

const nextPause = () => new Promise<void>((resolve) => (onPause = resolve));

async function filmed() {
  await nextPause();
  await nextPause();
}

function recorded(tidy: () => Promise<unknown> = () => Promise.resolve()) {
  frame = 'the form';
  time = 0;
  return recording({
    tidy,
    take: () => Promise.resolve(Buffer.from(frame)),
    pause: () => Promise.resolve(onPause?.()),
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
    ({ shots } = await film.stop());
  });

  it('keeps each screen once', () => {
    expect(framesIn(shots.slice(0, -1))).toEqual(['the form', 'saving', 'saved']);
  });

  it('holds the last one', () => {
    expect(framesIn(shots.slice(-2))).toEqual(['saved', 'saved']);
  });

  it('leaves out the time between them', () => {
    expect(delaysIn(shots)).toEqual([1000, 1000, 2000]);
  });
});

describe('when the screen stays still for a long time', () => {
  let shots: Shot[];

  beforeEach(async () => {
    const film = recorded();
    await film.start();
    await film.during(change('saved', 30_000));
    ({ shots } = await film.stop());
  });

  it('shortens the wait', () => {
    expect(delaysIn(shots)).toEqual([1500, 2000]);
  });
});

describe('when the screen changes twice after a long still, in one step', () => {
  let shots: Shot[];

  beforeEach(async () => {
    const film = recorded();
    await film.start();
    await film.during(async () => {
      time += 30_000;
      frame = 'saving';
      await filmed();
      time += 300;
      frame = 'saved';
    });
    ({ shots } = await film.stop());
  });

  it('plays the second change as quickly as it happened', () => {
    expect(delaysIn(shots)).toEqual([1500, 300, 2000]);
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
  let stopped: Promise<unknown>;

  beforeEach(() => {
    stopped = recorded().stop();
    stopped.catch(() => undefined);
  });

  it('refuses', async () => {
    await expect(stopped).rejects.toThrow('start_recording first');
  });
});

describe('when a recording is refused', () => {
  let tidied: number;

  beforeEach(async () => {
    tidied = 0;
    const film = recorded(() => Promise.resolve((tidied += 1)));
    await film.stop().catch(() => undefined);
  });

  it('still tidies the screen', () => {
    expect(tidied).toBe(1);
  });
});

const framesOf = (count: number) => Array.from({ length: count }, (_, at) => ({ png: Buffer.from(`frame ${at}`), at }));

type SizedArguments = { shots: Shot[]; widest: number };

const sized = ({ shots, widest }: SizedArguments) => Promise.resolve(Buffer.alloc(shots.length * widest * 100));

describe('when a GIF is too big at its widest', () => {
  let made: Awaited<ReturnType<typeof gifWithin>>;

  beforeEach(async () => {
    made = await gifWithin({ shots: framesOf(10), widths: [1200, 800], encode: sized });
  });

  it('is made narrower', () => {
    expect(made.gif.byteLength).toBe(800_000);
  });

  it('is not called cut', () => {
    expect(made.isCut).toBe(false);
  });
});

describe('when a GIF is too big at every width', () => {
  let made: Awaited<ReturnType<typeof gifWithin>>;
  let encoded: Shot[];

  beforeEach(async () => {
    const encode = vi.fn(sized);
    made = await gifWithin({ shots: framesOf(16), widths: [1200], encode });
    encoded = encode.mock.lastCall?.[0].shots ?? [];
  });

  it('keeps the frames from the start', () => {
    expect(framesIn(encoded.slice(0, -1))).toEqual(framesIn(framesOf(6)));
  });

  it('loses its end until it fits', () => {
    expect(made.gif.byteLength).toBe(840_000);
  });

  it('is called cut', () => {
    expect(made.isCut).toBe(true);
  });
});

describe('when even the start of a recording is too big', () => {
  let made: Promise<unknown>;

  beforeEach(() => {
    made = gifWithin({ shots: framesOf(3), widths: [20_000], encode: sized });
    made.catch(() => undefined);
  });

  it('refuses it', async () => {
    await expect(made).rejects.toThrow('Record fewer steps');
  });
});

describe('when a recording shows just over half a minute of changes', () => {
  let stopped: { shots: Shot[]; isCut: boolean };

  beforeEach(async () => {
    const film = recorded();
    await film.start();
    for (let step = 1; step <= 21; step += 1) {
      await film.during(change(`step ${step}`, 800));
    }
    stopped = await film.stop();
  });

  it('keeps the first half minute, with its last screen held', () => {
    expect(stopped.shots.at(-1)?.at).toBe(32_000);
  });

  it('is called cut', () => {
    expect(stopped.isCut).toBe(true);
  });
});

describe('when the screen changes quickly after the cut', () => {
  let shots: Shot[];

  beforeEach(async () => {
    const film = recorded();
    await film.start();
    await film.during(change('first', 300));
    for (let step = 1; step <= 18; step += 1) {
      await film.during(change(`step ${step}`, 800));
    }
    await film.during(change('last kept', 300));
    await film.during(change('too late', 800));
    await film.during(change('quick', 100));
    ({ shots } = await film.stop());
  });

  it('keeps nothing from after the cut', () => {
    expect(framesIn(shots.slice(-2))).toEqual(['last kept', 'last kept']);
  });
});
