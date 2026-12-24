import { apiErrorCode } from '@rota-ready/shared';
import { RotaStatus, type Venue } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { findRotaOfWeek, lockRotaUntilCommit, type RotaDepartment } from '#src/modules/rotas/rota-data.js';
import { readDiscardPlan } from '#src/modules/unsent-changes/read-discard-plan.js';

type CreatePreviewDiscardServiceArguments = { db: Db; clock: Clock };

type PreviewDiscardArguments = { venue: Venue; department: RotaDepartment; weekStart: string };

export function createPreviewDiscardService({ db, clock }: CreatePreviewDiscardServiceArguments) {
  return async function previewDiscard({
    venue,
    department,
    weekStart,
  }: PreviewDiscardArguments): Promise<
    Refused<'rota_not_published'> | ({ ok: true } & Awaited<ReturnType<typeof readDiscardPlan>>)
  > {
    const rota = await findRotaOfWeek(db, { departmentId: department.id, weekStart });
    if (rota?.status !== RotaStatus.published) {
      return refuse(apiErrorCode.rota_not_published);
    }
    const plan = await db.$transaction(async (tx) => {
      await lockRotaUntilCommit(tx, rota.id);
      return readDiscardPlan(tx, { venue, department, rotaId: rota.id, now: clock.now() });
    });
    return { ok: true as const, ...plan };
  };
}

export type PreviewDiscardService = ReturnType<typeof createPreviewDiscardService>;
