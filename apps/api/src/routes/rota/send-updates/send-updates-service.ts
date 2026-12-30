import {
  apiErrorCode,
  formatDate,
  formatPreviousShiftTimes,
  formatShownShiftTimes,
  shiftUpdateKind,
} from '@rota-ready/shared';
import type { Logger } from 'pino';
import { RotaHistoryKind, RotaStatus, type StaffMember, type Venue } from '#src/generated/prisma/client.js';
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
import {
  findRotaOfWeek,
  findStaffMembers,
  lockRotaUntilCommit,
  type RotaDepartment,
} from '#src/modules/rotas/rota-data.js';
import type { NotifiedShiftTimes } from '#src/modules/shifts/shift-data.js';
import {
  findLiveAndNotifiedShiftsOfRota,
  writeSentUpdate,
} from '#src/modules/shift-notifications/shift-notification-data.js';
import { sentUpdateOf, type SentUpdate } from '#src/modules/shift-notifications/shift-notification.js';

interface SendUpdatesDependencies {
  db: Db;
  clock: Clock;
  staffLinkKey: Buffer;
  emailSender: EmailSender;
  webUrl: string;
  logger: Logger;
}

export interface StaffMemberToUpdate extends StaffMemberToNotify {
  updates: ShiftUpdate[];
}

export type ShiftUpdate =
  | {
      kind: typeof shiftUpdateKind.added | typeof shiftUpdateKind.removed;
      staffMemberId: string;
      times: NotifiedShiftTimes;
    }
  | {
      kind: typeof shiftUpdateKind.changed;
      staffMemberId: string;
      times: NotifiedShiftTimes;
      previous: NotifiedShiftTimes;
    };

function updatesOf({ nowNotified, notifiedBefore, removal }: SentUpdate): ShiftUpdate[] {
  const { added, changed, removed } = shiftUpdateKind;
  const toldRemoved = removal ? [{ kind: removed, staffMemberId: removal.staffMemberId, times: removal }] : [];
  if (!nowNotified) {
    return toldRemoved;
  }
  const { staffMemberId } = nowNotified;
  if (notifiedBefore?.staffMemberId === staffMemberId) {
    return [{ kind: changed, staffMemberId, times: nowNotified, previous: notifiedBefore }];
  }
  return [...toldRemoved, { kind: added, staffMemberId, times: nowNotified }];
}

function formatUntilClose(start: string) {
  return t('shiftTimes.untilClose', { start });
}

function describeUpdate(update: ShiftUpdate, timeZone: string) {
  const day = formatDate(update.times.startsAt, { timeZone });
  const times = formatShownShiftTimes(update.times, { timeZone, formatUntilClose });
  if (update.kind !== shiftUpdateKind.changed) {
    return t(`shiftUpdatesEmail.${update.kind}`, { day, times });
  }
  const previousTimes = formatPreviousShiftTimes(update.previous, update.times.startsAt, {
    timeZone,
    formatUntilClose,
  });
  return t('shiftUpdatesEmail.changed', { day, times, previousTimes });
}

function updatesFor(staffMember: StaffMember, updates: ShiftUpdate[]) {
  return updates
    .filter(({ staffMemberId }) => staffMemberId === staffMember.id)
    .toSorted((a, b) => a.times.startsAt.getTime() - b.times.startsAt.getTime());
}

type ShiftOfRota = Awaited<ReturnType<typeof findLiveAndNotifiedShiftsOfRota>>[number];

function unsentOf(shift: ShiftOfRota, rotaStatus: RotaStatus) {
  const update = sentUpdateOf(shift, rotaStatus);
  return update ? [{ shift, update }] : [];
}

type SendUpdatesArguments = {
  venue: Venue;
  userId: string;
  department: RotaDepartment;
  weekStart: string;
};

export function createSendUpdatesService({
  db,
  clock,
  staffLinkKey,
  emailSender,
  webUrl,
  logger,
}: SendUpdatesDependencies) {
  const notifyStaff = createNotifyStaff({ db, staffLinkKey, emailSender, webUrl, logger });

  return async function sendUpdates({
    venue,
    userId,
    department,
    weekStart,
  }: SendUpdatesArguments): Promise<
    ({ ok: true } & NotifyResult<StaffMemberToUpdate>) | Refused<'rota_not_published'>
  > {
    const rota = await findRotaOfWeek(db, { departmentId: department.id, weekStart });
    if (rota?.status !== RotaStatus.published) {
      return refuse(apiErrorCode.rota_not_published);
    }
    const unsent = await db.$transaction(async (tx) => {
      await lockRotaUntilCommit(tx, rota.id);
      const shifts = await findLiveAndNotifiedShiftsOfRota(tx, rota.id);
      const toSend = shifts.flatMap((shift) => unsentOf(shift, rota.status));
      for (const { shift, update } of toSend) {
        await writeSentUpdate(tx, shift.id, update);
      }
      if (toSend.length > 0) {
        await recordRotaHistory(tx, clock.now(), {
          venueId: venue.id,
          rotaId: rota.id,
          userId,
          kind: RotaHistoryKind.updates_sent,
          after: { shiftIds: toSend.map(({ shift }) => shift.id) },
        });
      }
      return toSend.map(({ update }) => update);
    });
    const updates = unsent.flatMap(updatesOf);
    const affected = await findStaffMembers(db, [...new Set(updates.map(({ staffMemberId }) => staffMemberId))]);
    const notified = await notifyStaff(
      venue,
      affected.map((staffMember) => ({ staffMember, updates: updatesFor(staffMember, updates) })),
      ({ staffMember, updates: theirUpdates }, staffLinkUrl) => {
        const changes = theirUpdates.map((update) => describeUpdate(update, venue.timeZone)).join('\n');
        const details = { ...staffLinkEmailDetails(venue, weekStart, staffMember), staffLinkUrl, changes };
        return {
          subject: t('shiftUpdatesEmail.subject', details),
          text: t('shiftUpdatesEmail.body', details),
        };
      },
    );
    return { ok: true, ...notified };
  };
}

export type SendUpdatesService = ReturnType<typeof createSendUpdatesService>;
