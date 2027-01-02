import { apiErrorCode, type ApiErrorCode } from '@rota-ready/shared';
import type { Prisma, StaffMember } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import {
  decryptStaffLinkToken,
  encryptStaffLinkToken,
  generateStaffLinkToken,
  hashStaffLinkToken,
} from '#src/modules/staff-links/staff-link-token.js';
import { lockVenueUntilCommit } from '#src/modules/venues/venue-data.js';
import {
  findStaffMember,
  lockActiveStaffMemberUntilCommit,
  setStaffLinkIfMissing,
  updateActiveStaffMember,
  type StaffMemberKey,
  type StaffMemberWithRoles,
} from './staff-member-data.js';

export type StaffMemberResult<Code extends ApiErrorCode> =
  Refused<Code> | { ok: true; staffMember: StaffMemberWithRoles };

export function newStaffLinkColumns(staffLinkKey: Buffer) {
  const token = generateStaffLinkToken();
  return {
    token,
    columns: {
      staffLinkTokenHash: hashStaffLinkToken(token),
      staffLinkTokenCiphertext: encryptStaffLinkToken(token, staffLinkKey),
    },
  };
}

type WithStaffMemberLockedArguments = StaffMemberKey & { seenVersion: number | undefined };

export function withStaffMemberLocked<Code extends ApiErrorCode = never>(
  db: Db,
  { seenVersion, ...key }: WithStaffMemberLockedArguments,
  work: (tx: Prisma.TransactionClient) => Promise<StaffMemberResult<Code>>,
): Promise<StaffMemberResult<Code | 'not_found' | 'staff_member_out_of_date'>> {
  return db.$transaction(async (tx) => {
    await lockVenueUntilCommit(tx, key.venueId);
    if (!(await lockActiveStaffMemberUntilCommit(tx, key))) {
      return refuse(apiErrorCode.not_found);
    }
    const { version } = await findStaffMember(tx, key.id);
    if (seenVersion !== undefined && version !== seenVersion) {
      return refuse(apiErrorCode.staff_member_out_of_date);
    }
    return work(tx);
  });
}

export async function saveStaffMember(
  tx: Prisma.TransactionClient,
  key: StaffMemberKey,
  columns: Prisma.StaffMemberUpdateInput,
): Promise<{ ok: true; staffMember: StaffMemberWithRoles }> {
  return { ok: true, staffMember: await updateActiveStaffMember(tx, key, columns) };
}

type CreateStaffMemberServiceArguments = { db: Db; staffLinkKey: Buffer };

export function createStaffMemberService({ db, staffLinkKey }: CreateStaffMemberServiceArguments) {
  async function staffLinkTokenOf(staffMember: StaffMember): Promise<string> {
    let current = staffMember;
    while (!current.staffLinkTokenCiphertext) {
      const { token, columns } = newStaffLinkColumns(staffLinkKey);
      if (await setStaffLinkIfMissing(db, current.id, columns)) {
        return token;
      }
      current = await findStaffMember(db, current.id);
    }
    return decryptStaffLinkToken(current.staffLinkTokenCiphertext, staffLinkKey);
  }

  return { staffLinkTokenOf };
}

export type StaffMemberService = ReturnType<typeof createStaffMemberService>;
