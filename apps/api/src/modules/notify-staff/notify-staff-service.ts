import { emailStatusSchema, notifiedBy, planAllows, type EmailStatus } from '@rota-ready/shared';
import type { Logger } from 'pino';
import type { StaffMember, Venue } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import type { EmailSender } from '#src/lib/email-sender.js';
import { createStaffMemberService } from '#src/modules/staff-members/staff-member-service.js';

interface NotifyStaffDependencies {
  db: Db;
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

export type StaffLinkEmailResult<Recipient extends StaffMemberToNotify = StaffMemberToNotify> = Recipient & {
  status: EmailStatus;
  staffLinkToken: string | null;
};

interface Email {
  subject: string;
  text: string;
}

type ComposeEmail<Recipient extends StaffMemberToNotify> = (recipient: Recipient, staffLinkUrl: string) => Email;

export type NotifyResult<Recipient extends StaffMemberToNotify> =
  | { notifiedBy: typeof notifiedBy.owner; staffMembers: StaffMemberWithStaffLink<Recipient>[] }
  | { notifiedBy: typeof notifiedBy.rota_ready; emails: StaffLinkEmailResult<Recipient>[] };

type Notifier = <Recipient extends StaffMemberToNotify>(
  recipients: Recipient[],
  message: ComposeEmail<Recipient>,
) => Promise<NotifyResult<Recipient>>;

export function createNotifyStaff({ db, staffLinkKey, emailSender, webUrl, logger }: NotifyStaffDependencies) {
  const { staffLinkTokenOf } = createStaffMemberService({ db, staffLinkKey });

  async function emailStaffLink<Recipient extends StaffMemberToNotify>(
    recipient: Recipient,
    message: ComposeEmail<Recipient>,
  ): Promise<StaffLinkEmailResult<Recipient>> {
    const { staffMember } = recipient;
    const token = await staffLinkTokenOf(staffMember);
    if (!staffMember.email) {
      return { ...recipient, status: emailStatusSchema.enum.no_email, staffLinkToken: token };
    }
    const email = message(recipient, new URL(`/s/${token}`, webUrl).href);
    const sent = await emailSender.send({ to: staffMember.email, ...email });
    if (!sent.ok) {
      logger.warn({ staffMemberId: staffMember.id }, 'Staff Link email failed');
      return { ...recipient, status: emailStatusSchema.enum.failed, staffLinkToken: token };
    }
    return { ...recipient, status: emailStatusSchema.enum.sent, staffLinkToken: null };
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
