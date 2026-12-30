import { randomUUID } from 'node:crypto';
import { demoStatus, type DemoTiming } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import type { DemoTemplates } from '#src/modules/demo-templates/demo-template-service.js';

const COPY_TIMEOUT_MS = 30_000;

class CopyRolledBack extends Error {
  readonly copyMs: number | null;

  constructor(copyMs: number | null) {
    super('The timed copy was rolled back');
    this.copyMs = copyMs;
  }
}

type CreateTimeDemoCopyServiceArguments = { db: Db; templates: DemoTemplates };

export function createTimeDemoCopyService({ db, templates }: CreateTimeDemoCopyServiceArguments) {
  async function timeRolledBackCopy(weekStart: Date) {
    const startedAt = performance.now();
    const ownerUserId = randomUUID();
    const transaction = db.$transaction(
      async (tx) => {
        await tx.user.create({ data: { id: ownerUserId, email: `demo-timing-${ownerUserId}@demo.invalid` } });
        const venueId = await templates.copyTo(tx, { weekStart, ownerUserId });
        throw new CopyRolledBack(venueId ? Math.round(performance.now() - startedAt) : null);
      },
      { timeout: COPY_TIMEOUT_MS },
    );
    return transaction.catch((error: unknown) => {
      if (error instanceof CopyRolledBack) {
        return error.copyMs;
      }
      throw error;
    });
  }

  return async function timeDemoCopy(): Promise<DemoTiming> {
    const template = await templates.readyOrPrepare();
    if (template.status !== demoStatus.ready) {
      return { status: template.status };
    }
    const copyMs = await timeRolledBackCopy(template.weekStart);
    if (copyMs === null) {
      return { status: demoStatus.preparing };
    }
    return { status: demoStatus.timed, buildMs: template.buildMs, copyMs };
  };
}

export type TimeDemoCopyService = ReturnType<typeof createTimeDemoCopyService>;
