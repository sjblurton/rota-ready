import type { EmailStatus, ShiftUpdate } from '@rota-ready/shared';

export interface PersonToNotify {
  staffMemberId: string;
  name: string;
  staffLinkToken: string | null;
  status?: EmailStatus;
  updates?: ShiftUpdate[];
}
