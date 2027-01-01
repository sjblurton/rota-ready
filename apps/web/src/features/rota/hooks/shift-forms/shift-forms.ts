import { localDateOf, type Rota, type Shift, type StaffMember } from '@rota-ready/shared';
import { notifyManager } from '@tanstack/react-query';
import { useEffect, useId, useState, useSyncExternalStore } from 'react';

export interface ShiftForm {
  departmentId: string;
  weekStart: string;
  staffMember: StaffMember | undefined;
  edited?: { shift: Shift; timeZone: string };
}

interface ShiftForms {
  open: (ShiftForm & { id: string })[];
  changedHere: Record<string, number>;
}

let shiftForms: ShiftForms = { open: [], changedHere: {} };
const listeners = new Set<() => void>();
const notifyListeners = notifyManager.batchCalls(() => listeners.forEach((listener) => listener()));

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function update(change: (forms: ShiftForms) => ShiftForms) {
  shiftForms = change(shiftForms);
  notifyListeners();
}

function holdForShiftForm(held: ShiftForms['open'][number]) {
  update((forms) => ({ ...forms, open: [...forms.open, held] }));
  return () => {
    update((forms) => ({ ...forms, open: forms.open.filter(({ id }) => id !== held.id) }));
  };
}

export function useHoldForShiftForm(form: ShiftForm) {
  const id = useId();
  const [opened] = useState(form);
  useEffect(() => holdForShiftForm({ ...opened, id }), [opened, id]);
}

export function markShiftChangedHere({ id, version }: Pick<Shift, 'id' | 'version'>) {
  update((forms) => ({ ...forms, changedHere: { ...forms.changedHere, [id]: version } }));
}

export function markShiftDeletedHere({ id, version }: Pick<Shift, 'id' | 'version'>) {
  markShiftChangedHere({ id, version: version + 1 });
}

type UseHeldShiftFormsArguments = Pick<ShiftForm, 'departmentId' | 'weekStart'>;

export function useHeldShiftForms({ departmentId, weekStart }: UseHeldShiftFormsArguments) {
  const { open, changedHere } = useSyncExternalStore(subscribe, () => shiftForms);
  return open.filter(
    ({ edited, ...form }) =>
      form.departmentId === departmentId &&
      form.weekStart === weekStart &&
      !(edited && (changedHere[edited.shift.id] ?? 0) > edited.shift.version),
  );
}

export function hasLeftItsCell({ shift, timeZone }: NonNullable<ShiftForm['edited']>, now: Shift | undefined) {
  const dayOf = ({ startsAt }: Shift) => localDateOf(new Date(startsAt), timeZone);
  return !now || now.staffMemberId !== shift.staffMemberId || dayOf(now) !== dayOf(shift);
}

export function rotaWithOpenFormsInPlace(rota: Rota, forms: ShiftForm[]): Rota {
  const kept = new Map(
    forms.flatMap(({ edited }) => {
      const now = edited && rota.shifts.find(({ id }) => id === edited.shift.id);
      return edited && hasLeftItsCell(edited, now) ? [[edited.shift.id, edited.shift] as const] : [];
    }),
  );
  const staffMemberIds = forms.flatMap(({ staffMember }) => (staffMember ? [staffMember.id] : []));
  const newRows = [...new Set(staffMemberIds)].filter((id) => rota.rows.every((row) => row.staffMemberId !== id));
  const isNotKept = ({ id }: { id: string }) => !kept.has(id);
  return {
    ...rota,
    rows: [...rota.rows, ...newRows.map((staffMemberId) => ({ staffMemberId }))],
    shifts: [...rota.shifts.filter(isNotKept), ...kept.values()],
    removedShifts: rota.removedShifts.filter(isNotKept),
  };
}

export function withStaffMembersOfForms(staffMembers: StaffMember[], forms: ShiftForm[]) {
  const missing = forms.flatMap(({ staffMember }) =>
    staffMember && staffMembers.every(({ id }) => id !== staffMember.id) ? [staffMember] : [],
  );
  return [...staffMembers, ...new Map(missing.map((each) => [each.id, each])).values()];
}
