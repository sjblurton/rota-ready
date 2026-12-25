import { keptReason, type KeptReason } from '@rota-ready/shared';
import type { NotifiedShiftTimes, ShiftTimes } from '#src/modules/shifts/shift-data.js';

export interface UnsentShift {
  shiftId: string;
  current: NotifiedShiftTimes | null;
  lastSent: NotifiedShiftTimes | null;
}

export interface PlannedDiscard extends UnsentShift {
  keptReason: KeptReason | null;
}

interface DiscardSituation {
  unsent: UnsentShift[];
  untouched: ShiftTimes[];
  archivedStaffMemberIds: Set<string>;
  now: Date;
}

function hasStarted(times: ShiftTimes | null, now: Date) {
  return times !== null && times.startsAt <= now;
}

function overlaps(one: ShiftTimes, other: ShiftTimes) {
  return one.staffMemberId === other.staffMemberId && one.startsAt < other.endsAt && other.startsAt < one.endsAt;
}

function reasonAlone({ current, lastSent }: UnsentShift, { archivedStaffMemberIds, now }: DiscardSituation) {
  if (hasStarted(current, now) || hasStarted(lastSent, now)) {
    return keptReason.shift_started;
  }
  if (lastSent && archivedStaffMemberIds.has(lastSent.staffMemberId)) {
    return keptReason.person_archived;
  }
  return null;
}

function timesAfterDiscard({ current, lastSent, keptReason: reason }: PlannedDiscard) {
  return reason ? current : lastSent;
}

function findClash(planned: PlannedDiscard[], untouched: ShiftTimes[]) {
  return planned.find((change) => {
    const { lastSent } = change;
    if (!lastSent || change.keptReason) {
      return false;
    }
    const others = planned.filter((each) => each !== change).map(timesAfterDiscard);
    return [...untouched, ...others].some((other) => other !== null && overlaps(lastSent, other));
  });
}

export function planDiscard(situation: DiscardSituation): PlannedDiscard[] {
  const planned = situation.unsent.map((change) => ({ ...change, keptReason: reasonAlone(change, situation) }));
  for (;;) {
    const clashing: PlannedDiscard | undefined = findClash(planned, situation.untouched);
    if (!clashing) {
      return planned;
    }
    clashing.keptReason = keptReason.shift_clash;
  }
}
