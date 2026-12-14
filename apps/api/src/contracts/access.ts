import { apiErrorCode } from '@rota-ready/shared';
import type { Request } from 'express';
import { identify, type AuthConfig } from '#src/lib/auth.js';
import type { Db } from '#src/lib/db.js';
import type { ErrorStatuses } from '#src/lib/http-errors.js';
import { found, refuse } from '#src/lib/service-result.js';
import { isOperatorEmail } from '#src/modules/operators/operator-emails.js';
import { createStaffLinkService } from '#src/modules/staff-links/staff-link-service.js';
import { signedInUserOf } from '#src/modules/users/require-user.js';
import { venueMemberOf } from '#src/modules/venues/require-venue-member.js';
import { createVenueService } from '#src/modules/venues/venue-service.js';

export function accessGuards({
  db,
  authConfig,
  operatorEmails,
}: {
  db: Db;
  authConfig: AuthConfig;
  operatorEmails: readonly string[];
}) {
  const venues = createVenueService({ db });
  const staffLinks = createStaffLinkService({ db });
  return {
    public: (_req: Request) => Promise.resolve(found({ context: {} })),
    identity: async (req: Request) => {
      const identity = await identify(req, authConfig);
      return identity ? found({ context: { identity } }) : refuse(apiErrorCode.unauthorized);
    },
    user: async (req: Request) => {
      const signedIn = await signedInUserOf(req, authConfig, db);
      return signedIn.ok ? found({ context: { user: signedIn.user } }) : signedIn;
    },
    operator: async (req: Request) => {
      const identity = await identify(req, authConfig);
      return identity && isOperatorEmail(operatorEmails, identity.email)
        ? found({ context: { identity } })
        : refuse(apiErrorCode.not_found);
    },
    venueMember: async (req: Request) => {
      const membership = await venueMemberOf(req, authConfig, db, venues);
      return membership.ok ? found({ context: membership.member }) : membership;
    },
    staffLink: async (req: Request) => {
      const { token } = req.params;
      if (typeof token !== 'string') return refuse(apiErrorCode.not_found);
      const linked = await staffLinks.staffMemberFor(token);
      return linked.ok ? found({ context: { staffMember: linked.staffMember } }) : linked;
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
  identity: { unauthorized: 401 },
  user: { unauthorized: 401, forbidden: 403 },
  operator: { not_found: 404 },
  venueMember: { unauthorized: 401, forbidden: 403, not_found: 404 },
  staffLink: { not_found: 404 },
} as const satisfies { [A in Access]: ErrorStatuses<AccessCode<A>> };
