import { apiErrorCode, type SeenShift } from '@rota-ready/shared';
import type { Logger } from 'pino';
import { RotaHistoryKind, RotaStatus, type Prisma, type Venue } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import type { EmailSender } from '#src/lib/email-sender.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { t } from '#src/i18n/i18n.js';
import { staffLinkEmailDetails } from '#src/modules/notify-staff/notify-staff-email.js';
import {
  createNotifyStaff,
  type NotifyResult,
  type StaffMemberToNotify,
} from '#src/modules/notify-staff/notify-staff-service.js';
import { recordRotaHistory } from '#src/modules/rota-history/rota-history.js';
import { findOrStartRota, findRota, lockRotaUntilCommit, type RotaDepartment } from '#src/modules/rotas/rota-data.js';
import { markShiftsNotified } from '#src/modules/shift-notifications/shift-notification-data.js';
import { findLiveShiftVersions } from '#src/modules/shifts/shift-data.js';
import { shareVenueUntilCommit } from '#src/modules/venues/venue-data.js';
import { findActiveStaffMembersOnRota, markRotaPublished } from './publish-data.js';

interface PublishDependencies {
  db: Db;
  clock: Clock;
  staffLinkKey: Buffer;
  emailSender: EmailSender;
  webUrl: string;
  logger: Logger;
}

type HaveShiftsChangedSinceSeenArguments = { shifts: SeenShift[]; seenShifts: SeenShift[] };

function haveShiftsChangedSinceSeen({ shifts, seenShifts }: HaveShiftsChangedSinceSeenArguments) {
  const seenVersions = new Map(seenShifts.map(({ id, version }) => [id, version]));
  return shifts.length !== seenVersions.size || shifts.some(({ id, version }) => seenVersions.get(id) !== version);
}

type ReadPublishableShiftsArguments = { rotaId: string; seenShifts: SeenShift[] | undefined };

async function readPublishableShifts(
  tx: Prisma.TransactionClient,
  { rotaId, seenShifts }: ReadPublishableShiftsArguments,
) {
  const rota = await findRota(tx, rotaId);
  if (rota.status !== RotaStatus.draft) {
    return refuse(apiErrorCode.rota_already_published);
  }
  const shifts = await findLiveShiftVersions(tx, rotaId);
  if (shifts.length === 0) {
    return refuse(apiErrorCode.rota_has_no_shifts);
  }
  if (seenShifts && haveShiftsChangedSinceSeen({ shifts, seenShifts })) {
    return refuse(apiErrorCode.shift_out_of_date);
  }
  return { ok: true as const, shiftIds: shifts.map(({ id }) => id) };
}

type PublishArguments = {
  venue: Venue;
  userId: string;
  department: RotaDepartment;
  weekStart: string;
  seenShifts?: SeenShift[] | undefined;
};

export function createPublishService({ db, clock, staffLinkKey, emailSender, webUrl, logger }: PublishDependencies) {
  const notifyStaff = createNotifyStaff({ db, staffLinkKey, emailSender, webUrl, logger });

  return async function publish({
    venue,
    userId,
    department,
    weekStart,
    seenShifts,
  }: PublishArguments): Promise<
    | ({ ok: true } & NotifyResult<StaffMemberToNotify>)
    | Refused<'rota_already_published' | 'rota_has_no_shifts' | 'shift_out_of_date'>
  > {
    const rota = await findOrStartRota(db, department, weekStart);
    const refused = await db.$transaction(async (tx) => {
      await lockRotaUntilCommit(tx, rota.id);
      await shareVenueUntilCommit(tx, venue.id);
      const publishable = await readPublishableShifts(tx, { rotaId: rota.id, seenShifts });
      if (!publishable.ok) {
        return publishable;
      }
      const now = clock.now();
      await markRotaPublished(tx, rota.id, now);
      await markShiftsNotified(tx, publishable.shiftIds);
      await recordRotaHistory(tx, now, {
        venueId: venue.id,
        rotaId: rota.id,
        userId,
        kind: RotaHistoryKind.published,
      });
      return null;
    });
    if (refused) {
      return refused;
    }
    const onRota = await findActiveStaffMembersOnRota(db, rota.id);
    const notified = await notifyStaff(
      venue,
      onRota.map((staffMember) => ({ staffMember })),
      ({ staffMember }, staffLinkUrl) => {
        const details = { ...staffLinkEmailDetails(venue, weekStart, staffMember), staffLinkUrl };
        return {
          subject: t('staffLinkEmail.subject', details),
          text: t('staffLinkEmail.body', details),
        };
      },
    );
    return { ok: true, ...notified };
  };
}

export type PublishService = ReturnType<typeof createPublishService>;
