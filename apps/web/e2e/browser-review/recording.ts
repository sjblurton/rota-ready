import type { Shot } from '../gif-of-shots.ts';
import { required } from '../required.ts';

const READING_MS = 700;
const LONGEST_STILL_MS = 1500;
const LAST_FRAME_HOLD_MS = 2000;
const LONGEST_GIF_MS = 30_000;
const MOST_GIF_BYTES = 1_000_000;

type RecordingArguments = {
  take: () => Promise<Buffer>;
  pause: () => Promise<unknown>;
  now: () => number;
  tidy: () => Promise<unknown>;
};

function heldAtTheEnd(shots: Shot[]) {
  const last = required(shots.at(-1), 'The recording has no frames.');
  return [...shots, { png: last.png, at: last.at + LAST_FRAME_HOLD_MS }];
}

export function recording({ take, pause, now, tidy }: RecordingArguments) {
  let shots: Shot[] | undefined;
  let resumeAt = 0;
  let isCut = false;

  async function shoot(into: Shot[], at: () => number) {
    if (isCut) {
      return 0;
    }
    const png = await take().catch(() => null);
    const last = into.at(-1);
    if (!png || last?.png.equals(png)) {
      return 0;
    }
    const happenedAt = at();
    const shownAt = Math.min(happenedAt, (last?.at ?? 0) + LONGEST_STILL_MS);
    if (shownAt > LONGEST_GIF_MS) {
      isCut = true;
      return 0;
    }
    into.push({ png, at: shownAt });
    return happenedAt - shownAt;
  }

  async function during<Answer>(act: () => Promise<Answer>) {
    const into = shots;
    if (!into) {
      return act();
    }
    const from = resumeAt;
    const began = now();
    let shortened = 0;
    const at = () => from + now() - began - shortened;
    const film = async () => {
      const removed = await shoot(into, at);
      shortened += removed;
    };
    const acted = new AbortController();
    const filming = (async () => {
      while (!acted.signal.aborted) {
        await film();
        await pause();
      }
    })();
    try {
      return await act();
    } finally {
      acted.abort();
      await filming;
      await film();
      resumeAt = (into.at(-1)?.at ?? 0) + READING_MS;
    }
  }

  return {
    during,
    isRecording: () => shots !== undefined,
    start: async () => {
      const into: Shot[] = [];
      isCut = false;
      await shoot(into, () => 0);
      shots = into;
      resumeAt = READING_MS;
    },
    stop: async () => {
      await tidy();
      const taken = required(shots, 'Nothing is being recorded. Call start_recording first.');
      shots = undefined;
      return { shots: heldAtTheEnd(taken), isCut };
    },
  };
}

type GifWithinArguments = {
  shots: Shot[];
  widths: number[];
  encode: (of: { shots: Shot[]; widest: number }) => Promise<Buffer>;
};

export async function gifWithin({ shots, widths, encode }: GifWithinArguments) {
  for (const widest of widths) {
    const gif = await encode({ shots, widest });
    if (gif.byteLength <= MOST_GIF_BYTES) {
      return { gif, isCut: false };
    }
  }
  const narrowest = required(widths.at(-1), 'A GIF needs a width.');
  let front = shots.slice(0, -1);
  while (front.length > 1) {
    front = front.slice(0, Math.floor((front.length * 3) / 4));
    const gif = await encode({ shots: heldAtTheEnd(front), widest: narrowest });
    if (gif.byteLength <= MOST_GIF_BYTES) {
      return { gif, isCut: true };
    }
  }
  throw new Error('The GIF is too big to show. Record fewer steps.');
}
