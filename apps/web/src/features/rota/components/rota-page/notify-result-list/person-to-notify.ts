import type { EmailStatus, ShiftUpdate } from '@rota-ready/shared';

export interface PersonToNotify {
  staffMemberId: string;
  name: string;
  phone?: string | null | undefined;
  staffLinkToken: string | null;
  status?: EmailStatus;
  updates?: ShiftUpdate[];
}
