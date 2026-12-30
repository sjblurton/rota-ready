import type { DbClient } from '#src/lib/db.js';
import { localDateOfColumn } from '#src/lib/local-date-column.js';

const BUILD_LOCK = 'demo_template_build';

export async function tryBuildLock(tx: DbClient) {
  const [row] = await tx.$queryRaw<[{ locked: boolean }]>`
    SELECT pg_try_advisory_xact_lock(hashtext(${BUILD_LOCK})) AS locked`;
  return row.locked;
}

export function findDemoTemplate(db: DbClient, weekStart: Date) {
  return db.demoTemplate.findUnique({ where: { weekStart } });
}

export async function lockReadyDemoTemplate(tx: DbClient, weekStart: Date) {
  const [row] = await tx.$queryRaw<{ venueId: string }[]>`
    SELECT venue_id AS "venueId" FROM demo_templates
    WHERE week_start = ${localDateOfColumn(weekStart)}::date AND venue_id IS NOT NULL
    FOR SHARE`;
  return row?.venueId ?? null;
}

type RecordDemoTemplateArguments = { weekStart: Date; ownerUserId: string };

export function recordDemoTemplate(db: DbClient, { weekStart, ownerUserId }: RecordDemoTemplateArguments) {
  return db.demoTemplate.create({ data: { weekStart, ownerUserId } });
}

type MarkDemoTemplateReadyArguments = { weekStart: Date; venueId: string; buildMs: number };

export function markDemoTemplateReady(db: DbClient, { weekStart, venueId, buildMs }: MarkDemoTemplateReadyArguments) {
  return db.demoTemplate.update({ where: { weekStart }, data: { venueId, buildMs } });
}

type MarkDemoTemplateFailedArguments = { weekStart: Date; failedAt: Date };

export function markDemoTemplateFailed(db: DbClient, { weekStart, failedAt }: MarkDemoTemplateFailedArguments) {
  return db.demoTemplate.update({ where: { weekStart }, data: { failedAt } });
}

export function findDemoTemplatesBefore(db: DbClient, weekStart: Date) {
  return db.demoTemplate.findMany({ where: { weekStart: { lt: weekStart } } });
}

export function deleteDemoTemplate(db: DbClient, weekStart: Date) {
  return db.demoTemplate.delete({ where: { weekStart } });
}

export async function findDemoTemplateOwnerIds(db: DbClient) {
  const templates = await db.demoTemplate.findMany({ select: { ownerUserId: true } });
  return templates.map(({ ownerUserId }) => ownerUserId);
}
