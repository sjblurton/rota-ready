import { localDateOf, type Rota, type Shift, type StaffMember } from '@rota-ready/shared';
import { queryOptions, skipToken, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

export interface ShiftForm {
  departmentId: string;
  weekStart: string;
  staffMember: StaffMember | undefined;
  edited?: { shift: Shift; timeZone: string };
}

interface ShiftForms {
  nextId: number;
  open: (ShiftForm & { id: number })[];
  changedHere: Record<string, number>;
}

const noShiftForms: ShiftForms = { nextId: 0, open: [], changedHere: {} };

const shiftFormsQuery = queryOptions({
  queryKey: ['shift-forms'],
  queryFn: skipToken,
  initialData: noShiftForms,
  gcTime: Infinity,
});

function update(queryClient: QueryClient, change: (forms: ShiftForms) => ShiftForms) {
  queryClient.setQueryData(shiftFormsQuery.queryKey, (forms = noShiftForms) => change(forms));
}

function holdForShiftForm(queryClient: QueryClient, form: ShiftForm) {
  const id = (queryClient.getQueryData(shiftFormsQuery.queryKey) ?? noShiftForms).nextId;
  update(queryClient, (forms) => ({ ...forms, nextId: id + 1, open: [...forms.open, { ...form, id }] }));
  return () => {
    update(queryClient, (forms) => ({ ...forms, open: forms.open.filter((each) => each.id !== id) }));
  };
}

type UseHoldForShiftFormArguments = { isSaving: boolean; rotaKey: readonly unknown[] };

export function useHoldForShiftForm(form: ShiftForm, { isSaving, rotaKey }: UseHoldForShiftFormArguments) {
  const queryClient = useQueryClient();
  const [opened] = useState({ form, rotaKey });
  useEffect(() => {
    const { edited } = opened.form;
    const now = queryClient.getQueryData<Rota>(opened.rotaKey)?.shifts.find(({ id }) => id === edited?.shift.id);
    const isStillInItsCell = edited !== undefined && !hasLeftItsCell(edited, now);
    if (isSaving && isStillInItsCell) {
      return;
    }
    return holdForShiftForm(queryClient, opened.form);
  }, [queryClient, opened, isSaving]);
}

export function markShiftChangedHere(queryClient: QueryClient, { id, version }: Pick<Shift, 'id' | 'version'>) {
  update(queryClient, (forms) => ({ ...forms, changedHere: { ...forms.changedHere, [id]: version } }));
}

export function markShiftDeletedHere(queryClient: QueryClient, { id, version }: Pick<Shift, 'id' | 'version'>) {
  markShiftChangedHere(queryClient, { id, version: version + 1 });
}

type UseHeldShiftFormsArguments = Pick<ShiftForm, 'departmentId' | 'weekStart'>;

export function useHeldShiftForms({ departmentId, weekStart }: UseHeldShiftFormsArguments) {
  const { data = noShiftForms } = useQuery(shiftFormsQuery);
  return data.open.filter(
    ({ edited, ...form }) =>
      form.departmentId === departmentId &&
      form.weekStart === weekStart &&
      !(edited && (data.changedHere[edited.shift.id] ?? 0) > edited.shift.version),
  );
}

function hasLeftItsCell({ shift, timeZone }: NonNullable<ShiftForm['edited']>, now: Shift | undefined) {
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
