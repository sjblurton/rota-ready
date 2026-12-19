import { apiErrorCode, memberRole, planAllows, type MemberRole } from '@rota-ready/shared';
import type { Request } from 'express';
import { z } from 'zod';
import type { Venue } from '#src/generated/prisma/client.js';
import type { AuthConfig } from '#src/lib/auth.js';
import type { Db } from '#src/lib/db.js';
import { found, refuse } from '#src/lib/service-result.js';
import type { DepartmentAccessService } from '#src/modules/department-access/department-access-service.js';
import { signedInUserOf } from '#src/modules/users/require-user.js';
import type { VenueService } from './venue-service.js';

export interface VenueViewerLocals {
  venue: Venue;
  userId: string;
  role: MemberRole;
  openDepartmentIds: 'all' | readonly string[];
}

const venueIdSchema = z.uuid();
const departmentIdSchema = z.uuid();

export function canOpenDepartment({ openDepartmentIds }: VenueViewerLocals, departmentId: string) {
  return openDepartmentIds === 'all' || openDepartmentIds.includes(departmentId);
}

export function onlyOpenTo<T>(viewer: VenueViewerLocals, items: T[], departmentIdOf: (item: T) => string) {
  return items.filter((item) => canOpenDepartment(viewer, departmentIdOf(item)));
}

async function viewerOf(
  req: Request,
  config: AuthConfig,
  db: Db,
  venues: VenueService,
  access: DepartmentAccessService,
) {
  const signedIn = await signedInUserOf(req, config, db);
  if (!signedIn.ok) return signedIn;
  const venueId = venueIdSchema.safeParse(req.params.venueId);
  const membership = venueId.success ? await venues.membershipOf(signedIn.user.id, venueId.data) : null;
  if (!membership) return refuse(apiErrorCode.not_found);
  const { venue, role } = membership;
  const base = { venue, userId: signedIn.user.id, role };
  if (role === memberRole.owner) return found({ viewer: { ...base, openDepartmentIds: 'all' as const } });
  if (!planAllows[venue.plan].managersAllowed) return refuse(apiErrorCode.not_found);
  const openDepartmentIds = await access.departmentIdsOf(signedIn.user.id, venue.id);
  return found({ viewer: { ...base, openDepartmentIds } });
}

export async function venueViewerOf(
  req: Request,
  config: AuthConfig,
  db: Db,
  venues: VenueService,
  access: DepartmentAccessService,
) {
  const viewed = await viewerOf(req, config, db, venues, access);
  return viewed.ok ? found({ viewer: viewed.viewer }) : viewed;
}

export async function departmentViewerOf(
  req: Request,
  config: AuthConfig,
  db: Db,
  venues: VenueService,
  access: DepartmentAccessService,
) {
  const viewed = await viewerOf(req, config, db, venues, access);
  if (!viewed.ok) return viewed;
  const departmentId = departmentIdSchema.safeParse(req.params.departmentId);
  if (!departmentId.success || !canOpenDepartment(viewed.viewer, departmentId.data)) {
    return refuse(apiErrorCode.not_found);
  }
  return found({ viewer: viewed.viewer });
}
