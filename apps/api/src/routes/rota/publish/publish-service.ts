import { apiErrorCode } from '@rota-ready/shared';
import type { Logger } from 'pino';
import { RotaHistoryKind, type Venue } from '#src/generated/prisma/client.js';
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
import { findOrStartRota, type RotaDepartment } from '#src/modules/rotas/rota-data.js';
import { markShiftsOfRotaNotified } from '#src/modules/shift-notifications/shift-notification-data.js';
import { findActiveStaffMembersOnRota, publishDraftRota } from './publish-data.js';

interface PublishDependencies {
  db: Db;
  clock: Clock;
  staffLinkKey: Buffer;
  emailSender: EmailSender;
  webUrl: string;
  logger: Logger;
}

type PublishArguments = {
  venue: Venue;
  userId: string;
  department: RotaDepartment;
  weekStart: string;
};

export function createPublishService({ db, clock, staffLinkKey, emailSender, webUrl, logger }: PublishDependencies) {
  const notifyStaff = createNotifyStaff({ db, staffLinkKey, emailSender, webUrl, logger });

  return async function publish({
    venue,
    userId,
    department,
    weekStart,
  }: PublishArguments): Promise<
    ({ ok: true } & NotifyResult<StaffMemberToNotify>) | Refused<'rota_already_published'>
  > {
    const rota = await findOrStartRota(db, department, weekStart);
    const published = await db.$transaction(async (tx) => {
      const now = clock.now();
      if (!(await publishDraftRota(tx, rota.id, now))) {
        return false;
      }
      await markShiftsOfRotaNotified(tx, rota.id);
      await recordRotaHistory(tx, now, {
        venueId: venue.id,
        rotaId: rota.id,
        userId,
        kind: RotaHistoryKind.published,
      });
      return true;
    });
    if (!published) {
      return refuse(apiErrorCode.rota_already_published);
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
