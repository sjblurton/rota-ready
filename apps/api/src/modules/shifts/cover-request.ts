import type { Shift } from '#src/generated/prisma/client.js';

type CoverColumns = Pick<Shift, 'coverAskedAt' | 'respondedAt'>;

export function isAskedForCover({ coverAskedAt, respondedAt }: CoverColumns) {
  return coverAskedAt !== null && coverAskedAt.getTime() === respondedAt?.getTime();
}
