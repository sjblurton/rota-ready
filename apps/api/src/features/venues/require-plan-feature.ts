import { apiErrorCode, planIncludes, type Feature } from '@rota-ready/shared';
import { sendError } from '#src/lib/http-errors.js';
import type { VenueRequestHandler } from './require-venue-member.js';

export function requirePlanFeature(wanted: Feature): VenueRequestHandler<unknown> {
  return (_req, res, next) => {
    if (!planIncludes(res.locals.venue.plan, wanted)) {
      sendError(res, apiErrorCode.not_in_plan);
      return;
    }
    next();
  };
}
