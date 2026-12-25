import { z } from 'zod';
import { RotaHistoryKind } from '#src/generated/prisma/client.js';

const editedShiftSchema = z.object({ staffMemberId: z.uuid(), roleId: z.uuid() });

const discardedShiftSchema = z.object({ shiftId: z.uuid() });

const discardedSchema = z.object({ shifts: z.array(discardedShiftSchema) });

interface HistoryEntry {
  kind: RotaHistoryKind;
  before: unknown;
  after: unknown;
}

function lastToldStaffAbout({ kind, after }: HistoryEntry, shiftId: string) {
  if (kind === RotaHistoryKind.published || kind === RotaHistoryKind.updates_sent) {
    return true;
  }
  if (kind !== RotaHistoryKind.changes_discarded) {
    return false;
  }
  return discardedSchema.safeParse(after).data?.shifts.some((shift) => shift.shiftId === shiftId) ?? false;
}

function roleHandedOn({ kind, before, after }: HistoryEntry) {
  if (kind !== RotaHistoryKind.shift_edited) {
    return undefined;
  }
  const was = editedShiftSchema.safeParse(before).data;
  const became = editedShiftSchema.safeParse(after).data;
  return was && became && was.staffMemberId !== became.staffMemberId ? was.roleId : undefined;
}

export function roleBeforeTheMove(history: HistoryEntry[], shiftId: string) {
  let roleId: string | undefined;
  for (const entry of history) {
    if (lastToldStaffAbout(entry, shiftId)) {
      roleId = undefined;
      continue;
    }
    roleId ??= roleHandedOn(entry);
  }
  return roleId;
}
