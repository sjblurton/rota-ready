import { apiErrorCode, specialDayRequestSchema, specialDaySchema } from '@rota-ready/shared';
import type { Response } from 'express';
import { z } from 'zod';
import { parseBody, sendError } from '#src/lib/http-errors.js';
import type { VenueMemberLocals, VenueRequestHandler } from '#src/features/venues/require-venue-member.js';
import type { SpecialDayKey, SpecialDayService } from './special-day-service.js';

type SpecialDayRequestHandler = VenueRequestHandler<{ specialDayId: string }>;

const specialDayIdSchema = z.uuid();

function specialDayKeyOrReject(
  res: Response<unknown, VenueMemberLocals>,
  specialDayId: string,
): SpecialDayKey | undefined {
  const id = specialDayIdSchema.safeParse(specialDayId);
  if (!id.success) {
    sendError(res, apiErrorCode.not_found);
    return undefined;
  }
  return { id: id.data, venue: res.locals.venue };
}

export function specialDayController(specialDays: SpecialDayService) {
  const listSpecialDays: VenueRequestHandler<object> = async (_req, res) => {
    const list = await specialDays.list(res.locals.venue);
    res.json(list.map((specialDay) => specialDaySchema.parse(specialDay)));
  };

  const addSpecialDay: VenueRequestHandler<object> = async (req, res) => {
    const request = parseBody(specialDayRequestSchema, req.body, res);
    if (!request) return;
    const result = await specialDays.add(res.locals.venue, request);
    if (!result.ok) return sendError(res, result.code);
    res.status(201).json(specialDaySchema.parse(result.specialDay));
  };

  const editSpecialDay: SpecialDayRequestHandler = async (req, res) => {
    const key = specialDayKeyOrReject(res, req.params.specialDayId);
    if (!key) return;
    const request = parseBody(specialDayRequestSchema, req.body, res);
    if (!request) return;
    const result = await specialDays.edit(key, request);
    if (!result.ok) return sendError(res, result.code);
    res.json(specialDaySchema.parse(result.specialDay));
  };

  const removeSpecialDay: SpecialDayRequestHandler = async (req, res) => {
    const key = specialDayKeyOrReject(res, req.params.specialDayId);
    if (!key) return;
    const result = await specialDays.remove(key);
    if (!result.ok) return sendError(res, result.code);
    res.status(204).end();
  };

  return { listSpecialDays, addSpecialDay, editSpecialDay, removeSpecialDay };
}
