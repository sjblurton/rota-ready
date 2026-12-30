import type { Shot } from '../gif-of-shots.ts';
import { required } from '../required.ts';

const READING_MS = 700;
const LONGEST_STILL_MS = 1500;
const LAST_FRAME_HOLD_MS = 2000;
const LONGEST_GIF_MS = 30_000;
const MOST_GIF_BYTES = 1_000_000;

type RecordingArguments = { take: () => Promise<Buffer>; pause: () => Promise<unknown>; now: () => number };

export function recording({ take, pause, now }: RecordingArguments) {
  let shots: Shot[] | undefined;
  let resumeAt = 0;

  async function shoot(into: Shot[], at: () => number) {
    const png = await take().catch(() => null);
    const last = into.at(-1);
    if (!png || last?.png.equals(png)) {
      return;
    }
    into.push({ png, at: Math.min(at(), (last?.at ?? 0) + LONGEST_STILL_MS) });
  }

  async function during<Answer>(act: () => Promise<Answer>) {
    const into = shots;
    if (!into) {
      return act();
    }
    const from = resumeAt;
    const began = now();
    const at = () => from + now() - began;
    const acted = new AbortController();
    const filming = (async () => {
      while (!acted.signal.aborted) {
        await shoot(into, at);
        await pause();
      }
    })();
    try {
      return await act();
    } finally {
      acted.abort();
      await filming;
      await shoot(into, at);
      resumeAt = (into.at(-1)?.at ?? 0) + READING_MS;
    }
  }

  return {
    during,
    isRecording: () => shots !== undefined,
    start: async () => {
      const into: Shot[] = [];
      await shoot(into, () => 0);
      shots = into;
      resumeAt = READING_MS;
    },
    stop: () => {
      const taken = required(shots, 'Nothing is being recorded. Call start_recording first.');
      shots = undefined;
      const last = required(taken.at(-1), 'The recording has no frames.');
      if (last.at > LONGEST_GIF_MS) {
        throw new Error('Not kept: nobody watches a GIF that long. Record fewer steps, or start nearer the moment.');
      }
      return [...taken, { png: last.png, at: last.at + LAST_FRAME_HOLD_MS }];
    },
  };
}

type GifWithinArguments = { widths: number[]; encode: (widest: number) => Promise<Buffer> };

export async function gifWithin({ widths, encode }: GifWithinArguments) {
  for (const widest of widths) {
    const gif = await encode(widest);
    if (gif.byteLength <= MOST_GIF_BYTES) {
      return gif;
    }
  }
  throw new Error('The GIF is too big to show. Record fewer steps.');
}
