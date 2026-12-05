import {
  apiErrorCode,
  byRoleName,
  byStaffMemberName,
  staffLinkSchema,
  staffMemberContactSchema,
  staffMemberDetailsSchema,
  staffMemberHoursSchema,
  staffMemberNoteSchema,
  staffMemberRolesSchema,
  staffMemberSchema,
} from '@rota-ready/shared';
import type { Response } from 'express';
import { z } from 'zod';
import { parseBody, sendError } from '#src/lib/http-errors.js';
import type { VenueMemberLocals, VenueRequestHandler } from '#src/features/venues/require-venue-member.js';
import type { StaffMemberKey, StaffMemberWithRoles } from './staff-member-data.js';
import type { StaffMemberService } from './staff-member-service.js';
import { hoursFromMinutes } from './weekly-hours.js';

type StaffMemberRequestHandler = VenueRequestHandler<{ staffMemberId: string }>;

const staffMemberIdSchema = z.uuid();

function toStaffMember(staffMember: StaffMemberWithRoles) {
  const { id, name, usualRole, roles, email, phone, targetMinutes, maximumMinutes, note } = staffMember;
  return staffMemberSchema.parse({
    id,
    name,
    usualRole,
    roles: roles.map(({ role }) => role).sort(byRoleName),
    email,
    phone,
    targetHours: hoursFromMinutes(targetMinutes),
    maximumHours: hoursFromMinutes(maximumMinutes),
    note,
  });
}

function staffMemberKeyOrReject(
  res: Response<unknown, VenueMemberLocals>,
  staffMemberId: string,
): StaffMemberKey | undefined {
  const id = staffMemberIdSchema.safeParse(staffMemberId);
  if (!id.success) {
    sendError(res, apiErrorCode.not_found);
    return undefined;
  }
  return { id: id.data, venueId: res.locals.venue.id };
}

export function staffMemberController(staffMembers: StaffMemberService) {
  const listStaffMembers: VenueRequestHandler<object> = async (_req, res) => {
    const list = await staffMembers.list(res.locals.venue.id);
    res.json(list.map(toStaffMember).sort(byStaffMemberName));
  };

  const addStaffMember: VenueRequestHandler<object> = async (req, res) => {
    const details = parseBody(staffMemberDetailsSchema, req.body, res);
    if (!details) return;
    const result = await staffMembers.add(res.locals.venue, details);
    if (!result.ok) return sendError(res, result.code);
    res.status(201).json(toStaffMember(result.staffMember));
  };

  const editStaffMember: StaffMemberRequestHandler = async (req, res) => {
    const contact = parseBody(staffMemberContactSchema, req.body, res);
    if (!contact) return;
    const key = staffMemberKeyOrReject(res, req.params.staffMemberId);
    if (!key) return;
    const result = await staffMembers.editContact(key, contact);
    if (!result.ok) return sendError(res, result.code);
    res.json(toStaffMember(result.staffMember));
  };

  const setStaffMemberRoles: StaffMemberRequestHandler = async (req, res) => {
    const roles = parseBody(staffMemberRolesSchema, req.body, res);
    if (!roles) return;
    const key = staffMemberKeyOrReject(res, req.params.staffMemberId);
    if (!key) return;
    const result = await staffMembers.setRoles(key, roles);
    if (!result.ok) return sendError(res, result.code);
    res.json(toStaffMember(result.staffMember));
  };

  const setStaffMemberHours: StaffMemberRequestHandler = async (req, res) => {
    const hours = parseBody(staffMemberHoursSchema, req.body, res);
    if (!hours) return;
    const key = staffMemberKeyOrReject(res, req.params.staffMemberId);
    if (!key) return;
    const result = await staffMembers.setHours(key, hours);
    if (!result.ok) return sendError(res, result.code);
    res.json(toStaffMember(result.staffMember));
  };

  const setStaffMemberNote: StaffMemberRequestHandler = async (req, res) => {
    const note = parseBody(staffMemberNoteSchema, req.body, res);
    if (!note) return;
    const key = staffMemberKeyOrReject(res, req.params.staffMemberId);
    if (!key) return;
    const result = await staffMembers.setNote(key, note);
    if (!result.ok) return sendError(res, result.code);
    res.json(toStaffMember(result.staffMember));
  };

  const archiveStaffMember: StaffMemberRequestHandler = async (req, res) => {
    const key = staffMemberKeyOrReject(res, req.params.staffMemberId);
    if (!key) return;
    const result = await staffMembers.archive(key);
    if (!result.ok) return sendError(res, result.code);
    res.status(204).end();
  };

  const getStaffLink: StaffMemberRequestHandler = async (req, res) => {
    const key = staffMemberKeyOrReject(res, req.params.staffMemberId);
    if (!key) return;
    const result = await staffMembers.staffLink(key);
    if (!result.ok) return sendError(res, result.code);
    res.json(staffLinkSchema.parse({ token: result.token }));
  };

  const regenerateStaffLink: StaffMemberRequestHandler = async (req, res) => {
    const key = staffMemberKeyOrReject(res, req.params.staffMemberId);
    if (!key) return;
    const result = await staffMembers.regenerateStaffLink(key);
    if (!result.ok) return sendError(res, result.code);
    res.json(staffLinkSchema.parse({ token: result.token }));
  };

  return {
    listStaffMembers,
    addStaffMember,
    editStaffMember,
    setStaffMemberRoles,
    setStaffMemberHours,
    setStaffMemberNote,
    archiveStaffMember,
    getStaffLink,
    regenerateStaffLink,
  };
}
