import { staffLinkPageSchema, type StaffLinkPage, type StaffLinkShift } from '@rota-ready/shared';
import { z } from 'zod';
import { startedShiftOf } from '../started-shift/started-shift';
import { staffMemberIdOfToken } from '@/features/staff-links/utils/staff-app-token/staff-app-token';

const storedStaffShiftsSchema = z.object({ loadedAt: z.number(), page: staffLinkPageSchema });

function storageKey(staffMemberId: string) {
  return `rota-ready:staff-shifts:${staffMemberId}`;
}

type StoreStaffShiftsArguments = { page: StaffLinkPage; loadedAt: number };

export function storeStaffShifts({ page, loadedAt }: StoreStaffShiftsArguments) {
  try {
    localStorage.setItem(storageKey(page.app.id), JSON.stringify({ loadedAt, page }));
  } catch {
    return;
  }
}

function storedText(staffMemberId: string) {
  try {
    return localStorage.getItem(storageKey(staffMemberId));
  } catch {
    return null;
  }
}

function jsonOf(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function asOf(page: StaffLinkPage, now: Date): StaffLinkPage {
  return {
    ...page,
    shifts: page.shifts
      .filter((shift) => new Date(shift.endsAt) > now)
      .map((shift) => (new Date(shift.startsAt) <= now ? startedShiftOf(shift) : shift)),
    removedShifts: page.removedShifts.filter((shift) => new Date(shift.startsAt) > now),
  };
}

function readStaffShifts(token: string) {
  const staffMemberId = staffMemberIdOfToken(token);
  if (!staffMemberId) {
    return null;
  }
  return storedStaffShiftsSchema.safeParse(jsonOf(storedText(staffMemberId) ?? 'null')).data ?? null;
}

export function storedStaffShifts(token: string, now: Date) {
  const stored = readStaffShifts(token);
  if (!stored) {
    return null;
  }
  return { loadedAt: stored.loadedAt, page: asOf(stored.page, now) };
}

export function updateStoredShifts(token: string, update: (shift: StaffLinkShift) => StaffLinkShift) {
  const stored = readStaffShifts(token);
  if (stored) {
    storeStaffShifts({ loadedAt: stored.loadedAt, page: { ...stored.page, shifts: stored.page.shifts.map(update) } });
  }
}

export function forgetStaffShifts(token: string) {
  const staffMemberId = staffMemberIdOfToken(token);
  if (staffMemberId) {
    localStorage.removeItem(storageKey(staffMemberId));
  }
}
