import {
  apiErrorCode,
  planAllows,
  type ApiErrorCode,
  type StaffMemberContact,
  type StaffMemberDetails,
  type StaffMemberRoles,
} from '@rota-ready/shared';
import type { Prisma, StaffMember, Venue } from '#src/generated/prisma/client.js';
import { findActiveRole, findActiveRolesAmong } from '#src/features/roles/role-data.js';
import type { Clock } from '#src/lib/clock.js';
import { isPrismaError, type Db } from '#src/lib/db.js';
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
  lockActiveStaffMemberUntilCommit,
  setStaffLinkIfMissing,
  updateActiveStaffMember,
  type StaffMemberKey,
  type StaffMemberWithRoles,
} from './staff-member-data.js';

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

  async function update(
    key: StaffMemberKey,
    data: (tx: Prisma.TransactionClient) => Promise<Prisma.StaffMemberUpdateInput | Refused<'not_found'>>,
  ): Promise<StaffMemberResult<'not_found' | 'staff_member_email_taken'>> {
    try {
      return await db.$transaction(async (tx) => {
        const columns = await data(tx);
        if ('ok' in columns) return columns;
        return { ok: true, staffMember: await updateActiveStaffMember(tx, key, columns) };
      });
    } catch (error) {
      if (isPrismaError(error, 'P2025')) return refuse(apiErrorCode.not_found);
      if (isPrismaError(error, 'P2002')) return refuse(apiErrorCode.staff_member_email_taken);
      throw error;
    }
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
      try {
        return await db.$transaction(async (tx) => {
          await lockVenueUntilCommit(tx, venue.id);
          const role = await findActiveRole(tx, venue.id, roleId);
          if (!role) return refuse(apiErrorCode.not_found);
          if ((await countActiveStaffMembers(tx, venue.id)) >= planAllows[venue.plan].staffMemberLimit) {
            return refuse(apiErrorCode.staff_member_limit_reached);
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
      } catch (error) {
        if (isPrismaError(error, 'P2002')) return refuse(apiErrorCode.staff_member_email_taken);
        throw error;
      }
    },

    async editContact(key: StaffMemberKey, contact: StaffMemberContact) {
      return update(key, async () => contact);
    },

    async setRoles(key: StaffMemberKey, { roleIds, usualRoleId }: StaffMemberRoles) {
      return update(key, async (tx) => {
        await lockVenueUntilCommit(tx, key.venueId);
        const roles = await findActiveRolesAmong(tx, key.venueId, roleIds);
        if (roles.length !== roleIds.length) return refuse(apiErrorCode.not_found);
        return {
          usualRole: { connect: { id: usualRoleId } },
          roles: {
            deleteMany: { roleId: { notIn: roleIds } },
            createMany: { data: roleIds.map((roleId) => ({ roleId })), skipDuplicates: true },
          },
        };
      });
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

    async regenerateStaffLink(
      key: StaffMemberKey,
    ): Promise<{ ok: true; token: string } | Refused<'not_found' | 'staff_member_email_taken'>> {
      const { token, columns } = newStaffLinkColumns();
      const result = await update(key, async () => columns);
      return result.ok ? { ok: true, token } : result;
    },
  };
}

export type StaffMemberService = ReturnType<typeof createStaffMemberService>;
