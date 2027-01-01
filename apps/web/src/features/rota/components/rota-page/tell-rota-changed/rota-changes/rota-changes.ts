import type { Shift } from '@rota-ready/shared';

export const rotaChangeKind = { added: 'added', changed: 'changed', deleted: 'deleted' } as const;

export type RotaChange =
  | { kind: typeof rotaChangeKind.added; now: Shift }
  | { kind: typeof rotaChangeKind.changed; seen: Shift; now: Shift }
  | { kind: typeof rotaChangeKind.deleted; seen: Shift };

type RotaChangesArguments = { seen: Shift[]; now: Shift[] };

function startOf(change: RotaChange) {
  return change.kind === rotaChangeKind.deleted ? change.seen.startsAt : change.now.startsAt;
}

export function rotaChanges({ seen, now }: RotaChangesArguments): RotaChange[] {
  const seenById = new Map(seen.map((shift) => [shift.id, shift]));
  const nowIds = new Set(now.map(({ id }) => id));
  const addedOrChanged = now.flatMap((shift): RotaChange[] => {
    const before = seenById.get(shift.id);
    if (!before) {
      return [{ kind: rotaChangeKind.added, now: shift }];
    }
    if (before.version === shift.version) {
      return [];
    }
    return [{ kind: rotaChangeKind.changed, seen: before, now: shift }];
  });
  const deleted = seen
    .filter(({ id }) => !nowIds.has(id))
    .map((shift): RotaChange => ({ kind: rotaChangeKind.deleted, seen: shift }));
  return [...addedOrChanged, ...deleted].toSorted((a, b) => startOf(a).localeCompare(startOf(b)));
}
