import { apiErrorCode } from '@rota-ready/shared';
import type { Request } from 'express';
import type { AuthConfig } from '#src/lib/auth.js';
import type { Db } from '#src/lib/db.js';
import type { ErrorStatuses } from '#src/lib/http-errors.js';
import { refuse } from '#src/lib/service-result.js';
import { createStaffLinkService } from '#src/features/staff-links/staff-link-service.js';
import { signedInUserOf } from '#src/features/users/require-user.js';
import { venueMemberOf } from '#src/features/venues/require-venue-member.js';
import { createVenueService } from '#src/features/venues/venue-service.js';

function granted<Context>(context: Context): { ok: true; context: Context } {
  return { ok: true, context };
}

export function accessGuards({ db, authConfig }: { db: Db; authConfig: AuthConfig }) {
  const venues = createVenueService({ db });
  const staffLinks = createStaffLinkService({ db });
  return {
    public: (_req: Request) => Promise.resolve(granted({})),
    user: async (req: Request) => {
      const found = await signedInUserOf(req, authConfig, db);
      return found.ok ? granted({ user: found.user }) : found;
    },
    venueMember: async (req: Request) => {
      const found = await venueMemberOf(req, authConfig, db, venues);
      return found.ok ? granted(found.member) : found;
    },
    staffLink: async (req: Request) => {
      const { token } = req.params;
      if (typeof token !== 'string') return refuse(apiErrorCode.not_found);
      const found = await staffLinks.staffMemberFor(token);
      return found.ok ? granted({ staffMember: found.staffMember }) : found;
    },
  };
}

export type AccessGuards = ReturnType<typeof accessGuards>;

export type Access = keyof AccessGuards;

type GuardResult<A extends Access> = Awaited<ReturnType<AccessGuards[A]>>;

export type AccessContext<A extends Access> = Extract<GuardResult<A>, { ok: true }>['context'];

type AccessCode<A extends Access> = Extract<GuardResult<A>, { ok: false }>['code'];

export const accessErrors = {
  public: {},
  user: { unauthorized: 401, forbidden: 403 },
  venueMember: { unauthorized: 401, forbidden: 403, not_found: 404 },
  staffLink: { not_found: 404 },
} as const satisfies { [A in Access]: ErrorStatuses<AccessCode<A>> };
