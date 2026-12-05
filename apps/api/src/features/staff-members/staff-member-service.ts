import {
  apiErrorCode,
  planAllows,
  type ApiErrorCode,
  type StaffMemberContact,
  type StaffMemberDetails,
  type StaffMemberHours,
  type StaffMemberNote,
  type StaffMemberRoles,
} from '@rota-ready/shared';
import type { Prisma, StaffMember, Venue } from '#src/generated/prisma/client.js';
import { findActiveRole, findActiveRolesAmong } from '#src/features/roles/role-data.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import {
  decryptStaffLinkToken,
  encryptStaffLinkToken,
  generateStaffLinkToken,
  hashStaffLinkToken,
} from '#src/features/staff-links/staff-link-token.js';
import { lockVenueUntilCommit } from '#src/features/venues/venue-data.js';
import {
  countActiveStaffMembers,
  createStaffMember,
  findActiveStaffMember,
  findActiveStaffMembers,
  findStaffMember,
  hasShiftEndingAfter,
  isEmailTaken,
  lockActiveStaffMemberUntilCommit,
  setStaffLinkIfMissing,
  updateActiveStaffMember,
  type StaffMemberKey,
  type StaffMemberWithRoles,
} from './staff-member-data.js';
import { minutesFromHours } from './weekly-hours.js';

interface StaffMemberServiceDependencies {
  db: Db;
  clock: Clock;
  staffLinkKey: Buffer;
}

type StaffMemberResult<Code extends ApiErrorCode> =
  | { ok: true; staffMember: StaffMemberWithRoles }
  | Refused<Code>;

export function createStaffMemberService({ db, clock, staffLinkKey }: StaffMemberServiceDependencies) {
  function newStaffLinkColumns() {
    const token = generateStaffLinkToken();
    return {
      token,
      columns: {
        staffLinkTokenHash: hashStaffLinkToken(token),
        staffLinkTokenCiphertext: encryptStaffLinkToken(token, staffLinkKey),
      },
    };
  }

  function withStaffMemberLocked<Code extends ApiErrorCode>(
    key: StaffMemberKey,
    work: (tx: Prisma.TransactionClient) => Promise<StaffMemberResult<Code>>,
  ): Promise<StaffMemberResult<Code | 'not_found'>> {
    return db.$transaction(async (tx) => {
      await lockVenueUntilCommit(tx, key.venueId);
      if (!(await lockActiveStaffMemberUntilCommit(tx, key))) return refuse(apiErrorCode.not_found);
      return work(tx);
    });
  }

  async function saveStaffMember(
    tx: Prisma.TransactionClient,
    key: StaffMemberKey,
    columns: Prisma.StaffMemberUpdateInput,
  ): Promise<{ ok: true; staffMember: StaffMemberWithRoles }> {
    return { ok: true, staffMember: await updateActiveStaffMember(tx, key, columns) };
  }

  async function staffLinkTokenOf(staffMember: StaffMember): Promise<string> {
    if (staffMember.staffLinkTokenCiphertext) {
      return decryptStaffLinkToken(staffMember.staffLinkTokenCiphertext, staffLinkKey);
    }
    const { token, columns } = newStaffLinkColumns();
    if (await setStaffLinkIfMissing(db, staffMember.id, columns)) return token;
    return staffLinkTokenOf(await findStaffMember(db, staffMember.id));
  }

  return {
    staffLinkTokenOf,

    list(venueId: string) {
      return findActiveStaffMembers(db, venueId);
    },

    async add(
      venue: Pick<Venue, 'id' | 'plan'>,
      details: StaffMemberDetails,
    ): Promise<
      StaffMemberResult<'not_found' | 'staff_member_email_taken' | 'staff_member_limit_reached'>
    > {
      const { roleId, ...contact } = details;
      return db.$transaction(async (tx) => {
        await lockVenueUntilCommit(tx, venue.id);
        const role = await findActiveRole(tx, venue.id, roleId);
        if (!role) return refuse(apiErrorCode.not_found);
        if ((await countActiveStaffMembers(tx, venue.id)) >= planAllows[venue.plan].staffMemberLimit) {
          return refuse(apiErrorCode.staff_member_limit_reached);
        }
        if (await isEmailTaken(tx, venue.id, contact.email)) {
          return refuse(apiErrorCode.staff_member_email_taken);
        }
        const staffMember = await createStaffMember(tx, {
          ...contact,
          usualRoleId: role.id,
          ...newStaffLinkColumns().columns,
          venueId: venue.id,
          roles: { create: { roleId: role.id } },
        });
        return { ok: true, staffMember };
      });
    },

    editContact(key: StaffMemberKey, contact: StaffMemberContact) {
      return withStaffMemberLocked(key, async (tx) => {
        if (await isEmailTaken(tx, key.venueId, contact.email, key.id)) {
          return refuse(apiErrorCode.staff_member_email_taken);
        }
        return saveStaffMember(tx, key, contact);
      });
    },

    setRoles(key: StaffMemberKey, { roleIds, usualRoleId }: StaffMemberRoles) {
      return withStaffMemberLocked(key, async (tx) => {
        const roles = await findActiveRolesAmong(tx, key.venueId, roleIds);
        if (roles.length !== roleIds.length) return refuse(apiErrorCode.not_found);
        return saveStaffMember(tx, key, {
          usualRole: { connect: { id: usualRoleId } },
          roles: {
            deleteMany: { roleId: { notIn: roleIds } },
            createMany: { data: roleIds.map((roleId) => ({ roleId })), skipDuplicates: true },
          },
        });
      });
    },

    setHours(key: StaffMemberKey, { targetHours, maximumHours }: StaffMemberHours) {
      return withStaffMemberLocked(key, (tx) =>
        saveStaffMember(tx, key, {
          targetMinutes: minutesFromHours(targetHours),
          maximumMinutes: minutesFromHours(maximumHours),
        }),
      );
    },

    setNote(key: StaffMemberKey, { note }: StaffMemberNote) {
      return withStaffMemberLocked(key, (tx) => saveStaffMember(tx, key, { note }));
    },

    async archive(
      key: StaffMemberKey,
    ): Promise<{ ok: true } | Refused<'not_found' | 'staff_member_has_upcoming_shifts'>> {
      const now = clock.now();
      return db.$transaction(async (tx) => {
        if (!(await lockActiveStaffMemberUntilCommit(tx, key))) return refuse(apiErrorCode.not_found);
        if (await hasShiftEndingAfter(tx, key.id, now)) {
          return refuse(apiErrorCode.staff_member_has_upcoming_shifts);
        }
        await updateActiveStaffMember(tx, key, { archivedAt: now, email: null });
        return { ok: true };
      });
    },

    async staffLink(key: StaffMemberKey): Promise<{ ok: true; token: string } | Refused<'not_found'>> {
      const staffMember = await findActiveStaffMember(db, key);
      if (!staffMember) return refuse(apiErrorCode.not_found);
      return { ok: true, token: await staffLinkTokenOf(staffMember) };
    },

    regenerateStaffLink(key: StaffMemberKey): Promise<{ ok: true; token: string } | Refused<'not_found'>> {
      const { token, columns } = newStaffLinkColumns();
      return db.$transaction(async (tx) => {
        if (!(await lockActiveStaffMemberUntilCommit(tx, key))) return refuse(apiErrorCode.not_found);
        await updateActiveStaffMember(tx, key, columns);
        return { ok: true, token };
      });
    },
  };
}

export type StaffMemberService = ReturnType<typeof createStaffMemberService>;
