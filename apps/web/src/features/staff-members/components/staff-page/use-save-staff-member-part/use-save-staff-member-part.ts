import { apiErrorCode, type StaffMember } from '@rota-ready/shared';
import type { ParseKeys, TFunction } from 'i18next';
import { useState } from 'react';
import type { FieldValues, UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { askToConfirm } from '@/components/confirm-dialog/confirm-dialog';
import {
  useFetchTheirStaffMember,
  useStaffMemberPartMutation,
  type StaffMemberPartName,
} from '@/features/staff-members/queries/staff-member-mutations/staff-member-mutations';
import { hasErrorCode } from '@/lib/api/api';

interface StaffMemberPartField<Body> {
  label: ParseKeys;
  of: (staffMember: StaffMember) => string;
  sent: (body: Body) => string;
  text: (staffMember: StaffMember, t: TFunction) => string;
}

export interface StaffMemberPart<Values extends FieldValues, Body> {
  name: StaffMemberPartName;
  values: (staffMember: StaffMember) => Values;
  settle?: (values: Values) => Values;
  fields: StaffMemberPartField<Body>[];
}

type Form<Values extends FieldValues> = Pick<UseFormReturn<Values>, 'getValues' | 'reset'>;

function comparable(value: unknown) {
  return JSON.stringify(Array.isArray(value) ? value.map(String).toSorted((a, b) => a.localeCompare(b)) : value);
}

type KeepTypedArguments<Values extends FieldValues> = {
  form: Form<Values>;
  before: Values;
  theirs: Values;
  settle: (values: Values) => Values;
};

function keepTyped<Values extends FieldValues>({ form, before, theirs, settle }: KeepTypedArguments<Values>) {
  const typed = Object.entries(form.getValues()).filter(
    ([name, value]) => comparable(value) !== comparable(before[name]),
  );
  form.reset(theirs, { keepFieldsRef: true });
  const kept = settle({ ...theirs, ...Object.fromEntries(typed) });
  form.reset(kept, { keepFieldsRef: true, keepDefaultValues: true });
}

type TellPartChangedArguments<Body> = {
  fields: StaffMemberPartField<Body>[];
  seen: StaffMember;
  theirs: StaffMember;
  onOk: () => void;
};

function useTellPartChanged(staffMemberId: string, part: StaffMemberPartName) {
  const { t } = useTranslation();

  return <Body>({ fields, seen, theirs, onOk }: TellPartChangedArguments<Body>) => {
    askToConfirm({
      actionKey: `${part}-changed:${staffMemberId}`,
      title: t(`staff.changed.${part}.title`),
      consequence: t(`staff.changed.${part}.description`),
      lines: fields.map((field) =>
        t('staff.changed.line', {
          field: t(field.label),
          now: field.text(theirs, t),
          was: field.text(seen, t),
        }),
      ),
      confirmLabel: t('staff.changed.ok'),
      kind: 'notice',
      onOk,
    });
  };
}

type UseSaveStaffMemberPartArguments<Values extends FieldValues, Body> = {
  venueId: string;
  staffMember: StaffMember;
  part: StaffMemberPart<Values, Body>;
  form: Form<Values>;
  onDone: () => void;
  onFailure: (error: Error) => void;
};

export function useSaveStaffMemberPart<Values extends FieldValues, Body extends object>(
  options: UseSaveStaffMemberPartArguments<Values, Body>,
) {
  const { venueId, staffMember, part, form, onDone, onFailure } = options;
  const ref = { venueId, staffMemberId: staffMember.id };
  const [seen, setSeen] = useState(staffMember);
  const fetchTheirs = useFetchTheirStaffMember(ref, part.name);
  const tellPartChanged = useTellPartChanged(staffMember.id, part.name);
  const mutation = useStaffMemberPartMutation<Body & { version: number }>({
    ...ref,
    part: part.name,
    onSuccess: (saved) => {
      hold(saved);
      onDone();
    },
    onError: (error, sent) => {
      if (!hasErrorCode(error, apiErrorCode.staff_member_out_of_date)) {
        onFailure(error);
        return;
      }
      return compareWithTheirs(error, sent).catch(() => onFailure(error));
    },
  });

  function hold(theirs: StaffMember) {
    setSeen(theirs);
    const settle = part.settle ?? ((values: Values) => values);
    keepTyped({ form, before: part.values(seen), theirs: part.values(theirs), settle });
  }

  async function compareWithTheirs(refusal: Error, sent: Body & { version: number }) {
    const theirs = await fetchTheirs();
    if (part.fields.every((field) => field.sent(sent) === field.of(theirs))) {
      hold(theirs);
      onDone();
      return;
    }
    const changed = part.fields.filter((field) => field.of(seen) !== field.of(theirs));
    if (changed.length > 0) {
      tellPartChanged({ fields: changed, seen, theirs, onOk: () => hold(theirs) });
      return;
    }
    const isSecondRefusal = sent.version !== seen.version;
    if (isSecondRefusal) {
      onFailure(refusal);
      return;
    }
    mutation.mutate({ ...sent, version: theirs.version });
  }

  function save(body: Body) {
    mutation.mutate({ ...body, version: seen.version });
  }

  return { save, isSaving: mutation.isPending };
}
