import type { EmailStatus, ShiftUpdate } from '@rota-ready/shared';

export interface PersonToNotify {
  staffMemberId: string;
  name: string;
  phone: string | null;
  staffLinkToken: string;
  status?: EmailStatus;
  updates?: ShiftUpdate[];
}
