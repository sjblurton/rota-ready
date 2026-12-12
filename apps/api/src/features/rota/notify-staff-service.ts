import { emailStatusSchema, notifiedBy, planAllows, type EmailStatus } from '@rota-ready/shared';
import type { Logger } from 'pino';
import type { StaffMember, Venue } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import type { EmailSender } from '#src/lib/email-sender.js';
import { createStaffMemberService } from '#src/features/staff-members/staff-member-service.js';

interface NotifyStaffDependencies {
  db: Db;
  clock: Clock;
  staffLinkKey: Buffer;
  emailSender: EmailSender;
  webUrl: string;
  logger: Logger;
}

export interface StaffMemberToNotify {
  staffMember: StaffMember;
}

export type StaffMemberWithStaffLink<Recipient extends StaffMemberToNotify = StaffMemberToNotify> = Recipient & {
  staffLinkToken: string;
};

export interface StaffLinkEmailResult {
  staffMember: StaffMember;
  status: EmailStatus;
}

interface Email {
  subject: string;
  text: string;
}

type ComposeEmail<Recipient extends StaffMemberToNotify> = (recipient: Recipient, staffLinkUrl: string) => Email;

export type NotifyResult<Recipient extends StaffMemberToNotify> =
  | { notifiedBy: typeof notifiedBy.owner; staffMembers: StaffMemberWithStaffLink<Recipient>[] }
  | { notifiedBy: typeof notifiedBy.rota_ready; emails: StaffLinkEmailResult[] };

type Notifier = <Recipient extends StaffMemberToNotify>(
  recipients: Recipient[],
  message: ComposeEmail<Recipient>,
) => Promise<NotifyResult<Recipient>>;

export function createNotifyStaff({ db, clock, staffLinkKey, emailSender, webUrl, logger }: NotifyStaffDependencies) {
  const { staffLinkTokenOf } = createStaffMemberService({ db, clock, staffLinkKey });

  async function emailStaffLink<Recipient extends StaffMemberToNotify>(
    recipient: Recipient,
    message: ComposeEmail<Recipient>,
  ): Promise<StaffLinkEmailResult> {
    const { staffMember } = recipient;
    if (!staffMember.email) return { staffMember, status: emailStatusSchema.enum.no_email };
    const token = await staffLinkTokenOf(staffMember);
    const email = message(recipient, new URL(`/s/${token}`, webUrl).href);
    const sent = await emailSender.send({ to: staffMember.email, ...email });
    if (!sent.ok) {
      logger.warn({ staffMemberId: staffMember.id }, 'Staff Link email failed');
      return { staffMember, status: emailStatusSchema.enum.failed };
    }
    return { staffMember, status: emailStatusSchema.enum.sent };
  }

  const notifiers: Record<keyof typeof notifiedBy, Notifier> = {
    [notifiedBy.owner]: async (recipients) => ({
      notifiedBy: notifiedBy.owner,
      staffMembers: await Promise.all(
        recipients.map(async (recipient) => ({
          ...recipient,
          staffLinkToken: await staffLinkTokenOf(recipient.staffMember),
        })),
      ),
    }),
    [notifiedBy.rota_ready]: async (recipients, message) => ({
      notifiedBy: notifiedBy.rota_ready,
      emails: await Promise.all(recipients.map((recipient) => emailStaffLink(recipient, message))),
    }),
  };

  return function notifyStaff<Recipient extends StaffMemberToNotify>(
    venue: Pick<Venue, 'plan'>,
    recipients: Recipient[],
    message: ComposeEmail<Recipient>,
  ): Promise<NotifyResult<Recipient>> {
    const notArchived = recipients.filter(({ staffMember }) => !staffMember.archivedAt);
    return notifiers[planAllows[venue.plan].staffNotifiedBy](notArchived, message);
  };
}
