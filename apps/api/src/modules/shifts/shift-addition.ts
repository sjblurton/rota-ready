import { RotaHistoryKind, type Prisma, type Venue } from '#src/generated/prisma/client.js';
import { recordRotaHistory, shiftSnapshotOf } from '#src/modules/rota-history/rota-history.js';
import { addRotaRows, findOrStartRota } from '#src/modules/rotas/rota-data.js';
import { createShift, type ShiftTimes, type ShiftWithRole } from './shift-data.js';

export type NewShift = ShiftTimes & { untilClose: boolean; roleId: string; notes: string | null };

type AddShiftsToRotaArguments = {
  venue: Venue;
  userId: string;
  departmentId: string;
  weekStart: string;
  staffMemberId: string;
  shifts: [NewShift, ...NewShift[]];
  now: Date;
};

export async function addShiftsToRota(
  tx: Prisma.TransactionClient,
  { venue, userId, departmentId, weekStart, staffMemberId, shifts, now }: AddShiftsToRotaArguments,
) {
  const rota = await findOrStartRota(tx, { id: departmentId, venueId: venue.id }, weekStart);
  const addedRow = await addRotaRows(tx, rota.id, [staffMemberId]);
  const create = (shift: NewShift) =>
    createShift(tx, { ...shift, venueId: venue.id, rotaId: rota.id, departmentId: rota.departmentId });
  const [first, ...others] = shifts;
  const added: [ShiftWithRole, ...ShiftWithRole[]] = [await create(first)];
  for (const shift of others) {
    added.push(await create(shift));
  }
  const inRota = { venueId: venue.id, rotaId: rota.id, userId };
  await recordRotaHistory(
    tx,
    now,
    ...(addedRow.count === 1 ? [{ ...inRota, kind: RotaHistoryKind.row_added, staffMemberId }] : []),
    ...added.map((shift) => ({
      ...inRota,
      kind: RotaHistoryKind.shift_added,
      shiftId: shift.id,
      after: shiftSnapshotOf(shift),
    })),
  );
  return { rotaStatus: rota.status, added };
}
