import { apiErrorCode, type StaffMember } from '@rota-ready/shared';
import type { ParseKeys, TFunction } from 'i18next';
import { useState } from 'react';
import type { FieldValues, UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { askToConfirm } from '@/components/confirm-dialog/confirm-dialog';
import {
  useFetchTheirStaffMember,
  useStaffMemberPartMutation,
  type FormWithEmail,
  type StaffMemberPartName,
} from '@/features/staff-members/queries/staff-member-mutations/staff-member-mutations';
import { hasErrorCode } from '@/lib/api/api';

interface StaffMemberPartField<Body> {
  label: ParseKeys;
  of: (staffMember: StaffMember) => string;
  sent: (body: Body) => string;
  text: (staffMember: StaffMember, t: TFunction) => string;
}

export type PartEdit<Values> = { before: Values; typed: Values; theirs: Values };

export interface StaffMemberPart<Values extends FieldValues, Body> {
  name: StaffMemberPartName;
  values: (staffMember: StaffMember) => Values;
  keep?: (edit: PartEdit<Values>) => Values;
  fields: StaffMemberPartField<Body>[];
}

type Form<Values extends FieldValues> = Pick<UseFormReturn<Values>, 'getValues' | 'reset'>;

function comparable(value: unknown) {
  return JSON.stringify(Array.isArray(value) ? value.map(String).toSorted((a, b) => a.localeCompare(b)) : value);
}

function keepChangedFields<Values extends FieldValues>({ before, typed, theirs }: PartEdit<Values>): Values {
  const changed = Object.entries(typed).filter(([name, value]) => comparable(value) !== comparable(before[name]));
  return { ...theirs, ...Object.fromEntries(changed) };
}

type KeepTypedArguments<Values extends FieldValues> = {
  form: Form<Values>;
  before: Values;
  theirs: Values;
  keep: (edit: PartEdit<Values>) => Values;
};

function keepTyped<Values extends FieldValues>({ form, before, theirs, keep }: KeepTypedArguments<Values>) {
  const kept = keep({ before, typed: form.getValues(), theirs });
  form.reset(theirs, { keepFieldsRef: true });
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

type UseSeenStaffMemberArguments<Values extends FieldValues, Body> = {
  venueId: string;
  staffMember: StaffMember;
  part: StaffMemberPart<Values, Body>;
  form: Form<Values>;
};

type CompareWithTheirsArguments<Body> = {
  sent: Body & { version: number };
  onSaved: () => void;
  onSaveAgain: (body: Body & { version: number }) => void;
  onRefused: () => void;
};

function useSeenStaffMember<Values extends FieldValues, Body>(options: UseSeenStaffMemberArguments<Values, Body>) {
  const { venueId, staffMember, part, form } = options;
  const [seen, setSeen] = useState(staffMember);
  const fetchTheirs = useFetchTheirStaffMember({ venueId, staffMemberId: staffMember.id }, part.name);
  const tellPartChanged = useTellPartChanged(staffMember.id, part.name);

  function hold(theirs: StaffMember) {
    setSeen(theirs);
    const keep = part.keep ?? keepChangedFields<Values>;
    keepTyped({ form, before: part.values(seen), theirs: part.values(theirs), keep });
  }

  async function compareWithTheirs({ sent, onSaved, onSaveAgain, onRefused }: CompareWithTheirsArguments<Body>) {
    const theirs = await fetchTheirs();
    if (part.fields.every((field) => field.sent(sent) === field.of(theirs))) {
      hold(theirs);
      onSaved();
      return;
    }
    const changed = part.fields.filter((field) => field.of(seen) !== field.of(theirs));
    if (changed.length > 0) {
      tellPartChanged({ fields: changed, seen, theirs, onOk: () => hold(theirs) });
      return;
    }
    const isSecondRefusal = sent.version !== seen.version;
    if (isSecondRefusal) {
      onRefused();
      return;
    }
    onSaveAgain({ ...sent, version: theirs.version });
  }

  return { seenVersion: seen.version, hold, compareWithTheirs };
}

type UseSaveStaffMemberPartArguments<Values extends FieldValues, Body> = UseSeenStaffMemberArguments<Values, Body> & {
  errorForm?: FormWithEmail;
  onDone: () => void;
  onFailure?: () => void;
};

export function useSaveStaffMemberPart<Values extends FieldValues, Body extends object>(
  options: UseSaveStaffMemberPartArguments<Values, Body>,
) {
  const { venueId, staffMember, part, errorForm, onDone, onFailure } = options;
  const { seenVersion, hold, compareWithTheirs } = useSeenStaffMember(options);
  const mutation = useStaffMemberPartMutation<Body & { version: number }>({
    venueId,
    staffMemberId: staffMember.id,
    part: part.name,
    form: errorForm,
    onSuccess: (saved) => {
      hold(saved);
      onDone();
    },
    onError: (error, sent, showError) => {
      function fail() {
        showError(error);
        onFailure?.();
      }
      if (!hasErrorCode(error, apiErrorCode.staff_member_out_of_date)) {
        fail();
        return;
      }
      return compareWithTheirs({
        sent,
        onSaved: onDone,
        onSaveAgain: (body) => mutation.mutate(body),
        onRefused: () => fail(),
      }).catch(() => fail());
    },
  });

  function save(body: Body) {
    mutation.mutate({ ...body, version: seenVersion });
  }

  return { save, isSaving: mutation.isPending };
}
