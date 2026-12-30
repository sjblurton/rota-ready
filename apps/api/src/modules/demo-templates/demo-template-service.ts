import { randomUUID } from 'node:crypto';
import { demoStatus, localDateOf, weekStartOf } from '@rota-ready/shared';
import type { Logger } from 'pino';
import type { DemoTemplate, Prisma } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { localDateColumn } from '#src/lib/local-date-column.js';
import { deleteRemovedShiftsOfVenues } from '#src/modules/shift-notifications/shift-notification-data.js';
import { buildReadyMadeVenue } from '#src/ready-made-venue/build-ready-made-venue.js';
import { TIME_ZONE } from '#src/ready-made-venue/red-lion.js';
import { copyVenue } from './copy-venue.js';
import {
  deleteDemoTemplate,
  findDemoTemplate,
  findDemoTemplatesBefore,
  lockReadyDemoTemplate,
  markDemoTemplateFailed,
  markDemoTemplateReady,
  recordDemoTemplate,
  tryBuildLock,
} from './demo-template-data.js';

const RETRY_AFTER_FAILURE_MS = 60_000;
const BUILD_TIMEOUT_MS = 10 * 60_000;
const REMOVE_TIMEOUT_MS = 30_000;

type CreateDemoTemplatesArguments = {
  db: Db;
  clock: Clock;
  staffLinkKey: Buffer;
  logger: Logger;
  plan?: Parameters<typeof buildReadyMadeVenue>[0]['plan'];
};

type CopyToArguments = { weekStart: Date; ownerUserId: string };

type DemoWeek = { today: string; weekStart: Date };

export function createDemoTemplates({ db, clock, staffLinkKey, logger, plan }: CreateDemoTemplatesArguments) {
  let building: Promise<void> | undefined;

  function currentWeek(): DemoWeek {
    const now = clock.now();
    return { today: localDateOf(now, TIME_ZONE), weekStart: localDateColumn(weekStartOf(now, TIME_ZONE)) };
  }

  function hasJustFailed({ failedAt }: DemoTemplate) {
    return failedAt !== null && clock.now().getTime() - failedAt.getTime() < RETRY_AFTER_FAILURE_MS;
  }

  async function remove({ weekStart, ownerUserId }: DemoTemplate) {
    await db.$transaction(
      async (tx) => {
        await deleteDemoTemplate(tx, weekStart);
        const ownedByTemplate = { members: { some: { userId: ownerUserId } } };
        await deleteRemovedShiftsOfVenues(tx, ownedByTemplate);
        await tx.venue.deleteMany({ where: ownedByTemplate });
        await tx.user.deleteMany({ where: { id: ownerUserId } });
      },
      { timeout: REMOVE_TIMEOUT_MS },
    );
  }

  async function build({ today, weekStart }: DemoWeek) {
    const ownerUserId = randomUUID();
    await recordDemoTemplate(db, { weekStart, ownerUserId });
    const owner = { id: ownerUserId, email: `demo-template-${ownerUserId}@demo.invalid` };
    const startedAt = performance.now();
    const venue = await buildReadyMadeVenue({ db, staffLinkKey, owner, today, ...(plan && { plan }) }).catch(
      async (error: unknown) => {
        await markDemoTemplateFailed(db, { weekStart, failedAt: clock.now() });
        throw error;
      },
    );
    const buildMs = Math.round(performance.now() - startedAt);
    await markDemoTemplateReady(db, { weekStart, venueId: venue.id, buildMs });
  }

  async function buildIfMissing(week: DemoWeek) {
    const template = await findDemoTemplate(db, week.weekStart);
    if (template?.venueId) {
      return;
    }
    if (template && hasJustFailed(template)) {
      return;
    }
    if (template) {
      await remove(template);
    }
    await build(week);
    const olderTemplates = await findDemoTemplatesBefore(db, week.weekStart);
    for (const old of olderTemplates) {
      await remove(old);
    }
  }

  function buildUnderLock(week: DemoWeek) {
    return db.$transaction(
      async (lock) => {
        if (!(await tryBuildLock(lock))) {
          return;
        }
        await buildIfMissing(week);
      },
      { timeout: BUILD_TIMEOUT_MS },
    );
  }

  function startBuilding(week: DemoWeek) {
    building ??= buildUnderLock(week)
      .catch((error: unknown) => logger.error({ err: error }, 'Preparing the demo template failed'))
      .finally(() => {
        building = undefined;
      });
  }

  return {
    async readyOrPrepare() {
      const week = currentWeek();
      const template = await findDemoTemplate(db, week.weekStart);
      if (template?.venueId && template.buildMs !== null) {
        return { status: demoStatus.ready, weekStart: week.weekStart, buildMs: template.buildMs };
      }
      if (template && hasJustFailed(template)) {
        return { status: demoStatus.failed };
      }
      startBuilding(week);
      return { status: demoStatus.preparing };
    },

    async copyTo(tx: Prisma.TransactionClient, { weekStart, ownerUserId }: CopyToArguments) {
      const venueId = await lockReadyDemoTemplate(tx, weekStart);
      if (!venueId) {
        return null;
      }
      return copyVenue(tx, { venueId, ownerUserId, staffLinkKey });
    },
  };
}

export type DemoTemplates = ReturnType<typeof createDemoTemplates>;
