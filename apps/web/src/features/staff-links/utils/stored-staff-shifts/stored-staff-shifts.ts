import { staffLinkPageSchema, type StaffLinkPage } from '@rota-ready/shared';
import { z } from 'zod';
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

export function storedStaffShifts(token: string) {
  const staffMemberId = staffMemberIdOfToken(token);
  if (!staffMemberId) {
    return null;
  }
  return storedStaffShiftsSchema.safeParse(jsonOf(storedText(staffMemberId) ?? 'null')).data ?? null;
}

export function forgetStaffShifts(token: string) {
  const staffMemberId = staffMemberIdOfToken(token);
  if (staffMemberId) {
    localStorage.removeItem(storageKey(staffMemberId));
  }
}
