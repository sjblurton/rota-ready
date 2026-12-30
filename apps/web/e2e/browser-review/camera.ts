import { required } from '../required.ts';

const MOST_SETTLE_ROUNDS = 8;

type CameraArguments = { take: () => Promise<Buffer>; pause: () => Promise<unknown> };

export function camera({ take, pause }: CameraArguments) {
  let seen: Buffer | undefined;

  async function settled() {
    let shown = await take();
    for (let round = 0; round < MOST_SETTLE_ROUNDS; round += 1) {
      await pause();
      const next = await take();
      if (next.equals(shown)) {
        return next;
      }
      shown = next;
    }
    return shown;
  }

  return {
    look: async () => {
      seen = await settled();
      return seen;
    },
    lastSeen: () => required(seen, 'Look at the screen first.'),
  };
}
