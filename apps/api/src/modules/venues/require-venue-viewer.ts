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

interface ViewerSources {
  req: Request;
  config: AuthConfig;
  db: Db;
  venues: VenueService;
  access: DepartmentAccessService;
}

const venueIdSchema = z.uuid();
const departmentIdSchema = z.uuid();

function canOpenDepartment({ openDepartmentIds }: VenueViewerLocals, departmentId: string) {
  return openDepartmentIds === 'all' || openDepartmentIds.includes(departmentId);
}

export function onlyOpenTo<T>(viewer: VenueViewerLocals, items: T[], departmentIdOf: (item: T) => string) {
  return items.filter((item) => canOpenDepartment(viewer, departmentIdOf(item)));
}

async function viewerOf({ req, config, db, venues, access }: ViewerSources) {
  const signedIn = await signedInUserOf(req, config, db);
  if (!signedIn.ok) {
    return signedIn;
  }
  const venueId = venueIdSchema.safeParse(req.params.venueId);
  const membership = venueId.success
    ? await venues.membershipOf({ userId: signedIn.user.id, venueId: venueId.data })
    : null;
  if (!membership) {
    return refuse(apiErrorCode.not_found);
  }
  const { venue, role } = membership;
  const base = { venue, userId: signedIn.user.id, role };
  if (role === memberRole.owner) {
    return found({ viewer: { ...base, openDepartmentIds: 'all' as const } });
  }
  if (!planAllows[venue.plan].managersAllowed) {
    return refuse(apiErrorCode.not_found);
  }
  const openDepartmentIds = await access.departmentIdsOf({ userId: signedIn.user.id, venueId: venue.id });
  return found({ viewer: { ...base, openDepartmentIds } });
}

export async function venueViewerOf({ req, config, db, venues, access }: ViewerSources) {
  const viewed = await viewerOf({ req, config, db, venues, access });
  return viewed.ok ? found({ viewer: viewed.viewer }) : viewed;
}

export async function departmentViewerOf({ req, config, db, venues, access }: ViewerSources) {
  const viewed = await viewerOf({ req, config, db, venues, access });
  if (!viewed.ok) {
    return viewed;
  }
  const departmentId = departmentIdSchema.safeParse(req.params.departmentId);
  if (!departmentId.success || !canOpenDepartment(viewed.viewer, departmentId.data)) {
    return refuse(apiErrorCode.not_found);
  }
  return found({ viewer: viewed.viewer });
}

export async function departmentEditorOf({ req, config, db, venues, access }: ViewerSources) {
  const viewed = await departmentViewerOf({ req, config, db, venues, access });
  if (!viewed.ok || viewed.viewer.role === memberRole.owner) {
    return viewed;
  }
  const departmentId = departmentIdSchema.parse(req.params.departmentId);
  const canEdit = await access.canEditDepartment({ userId: viewed.viewer.userId, departmentId });
  if (!canEdit) {
    return refuse(apiErrorCode.not_found);
  }
  return viewed;
}

export async function venueEditorOf({ req, config, db, venues, access }: ViewerSources) {
  const viewed = await viewerOf({ req, config, db, venues, access });
  if (!viewed.ok) {
    return viewed;
  }
  const { viewer } = viewed;
  if (viewer.role === memberRole.owner) {
    return found({ editor: viewer });
  }
  const canEdit = await access.canEditAnyDepartment({ userId: viewer.userId, venueId: viewer.venue.id });
  return canEdit ? found({ editor: viewer }) : refuse(apiErrorCode.not_found);
}
