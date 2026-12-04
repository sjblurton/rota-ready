import {
  apiErrorCode,
  mergeRoleSchema,
  moveRoleSchema,
  newRoleSchema,
  renameRoleSchema,
  roleSchema,
} from '@rota-ready/shared';
import type { Response } from 'express';
import { z } from 'zod';
import { parseBody, sendError } from '#src/lib/http-errors.js';
import type { VenueMemberLocals, VenueRequestHandler } from '#src/features/venues/require-venue-member.js';
import type { RoleKey, RoleService } from './role-service.js';

type RoleRequestHandler = VenueRequestHandler<{ roleId: string }>;

const roleIdSchema = z.uuid();

function roleKeyOrReject(res: Response<unknown, VenueMemberLocals>, roleId: string): RoleKey | undefined {
  const id = roleIdSchema.safeParse(roleId);
  if (!id.success) {
    sendError(res, apiErrorCode.not_found);
    return undefined;
  }
  return { id: id.data, venueId: res.locals.venue.id };
}

export function roleController(roles: RoleService) {
  const listRoles: VenueRequestHandler<object> = async (_req, res) => {
    const list = await roles.list(res.locals.venue.id);
    res.json(list.map((role) => roleSchema.parse(role)));
  };

  const addRole: VenueRequestHandler<object> = async (req, res) => {
    const newRole = parseBody(newRoleSchema, req.body, res);
    if (!newRole) return;
    const result = await roles.add(res.locals.venue.id, newRole);
    if (!result.ok) return sendError(res, result.code);
    res.status(201).json(roleSchema.parse(result.role));
  };

  const renameRole: RoleRequestHandler = async (req, res) => {
    const key = roleKeyOrReject(res, req.params.roleId);
    if (!key) return;
    const request = parseBody(renameRoleSchema, req.body, res);
    if (!request) return;
    const result = await roles.rename(key, request);
    if (!result.ok) return sendError(res, result.code);
    res.json(roleSchema.parse(result.role));
  };

  const mergeRole: RoleRequestHandler = async (req, res) => {
    const key = roleKeyOrReject(res, req.params.roleId);
    if (!key) return;
    const request = parseBody(mergeRoleSchema, req.body, res);
    if (!request) return;
    const result = await roles.merge(key, request);
    if (!result.ok) return sendError(res, result.code);
    res.json(roleSchema.parse(result.role));
  };

  const moveRole: RoleRequestHandler = async (req, res) => {
    const key = roleKeyOrReject(res, req.params.roleId);
    if (!key) return;
    const request = parseBody(moveRoleSchema, req.body, res);
    if (!request) return;
    const result = await roles.move(key, request);
    if (!result.ok) return sendError(res, result.code);
    res.json(roleSchema.parse(result.role));
  };

  const archiveRole: RoleRequestHandler = async (req, res) => {
    const key = roleKeyOrReject(res, req.params.roleId);
    if (!key) return;
    const result = await roles.archive(key);
    if (!result.ok) return sendError(res, result.code);
    res.status(204).end();
  };

  return { listRoles, addRole, renameRole, mergeRole, moveRole, archiveRole };
}
