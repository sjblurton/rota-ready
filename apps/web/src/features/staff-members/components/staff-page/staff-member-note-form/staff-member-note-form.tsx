import {
  STAFF_MEMBER_NOTE_MAX_LENGTH,
  toSavedText,
  staffMemberNoteSchema,
  type StaffMember,
  type StaffMemberNote,
} from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { FieldError } from '@/components/field-error/field-error';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/shadcn/components/ui/field';
import { Textarea } from '@/components/textarea/textarea';
import { useSetStaffMemberNote } from '@/features/staff-members/queries/staff-member-mutations/staff-member-mutations';
import { StaffMemberFormBody } from '../staff-member-form-body/staff-member-form-body';
import {
  StaffMemberFormButtons,
  type StaffMemberFormLayout,
} from '../staff-member-form-buttons/staff-member-form-buttons';
import { useFocusOnMount } from '@/lib/use-focus-on-mount/use-focus-on-mount';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';

interface StaffMemberNoteFormProps {
  venueId: string;
  staffMember: StaffMember;
  draftsWithAi: boolean;
  layout: StaffMemberFormLayout;
  onDone: () => void;
}

export function StaffMemberNoteForm({ venueId, staffMember, draftsWithAi, layout, onDone }: StaffMemberNoteFormProps) {
  const { t } = useTranslation();
  const id = useId();
  const form = useForm<z.input<typeof staffMemberNoteSchema>, unknown, StaffMemberNote>({
    resolver: zodResolver(staffMemberNoteSchema),
    defaultValues: { note: staffMember.note ?? '' },
  });
  const note = useWatch({ control: form.control, name: 'note' }) ?? '';
  const { errors } = form.formState;
  const save = useSetStaffMemberNote({ venueId, staffMemberId: staffMember.id }, { onSuccess: onDone });
  const unsavedChangesRef = useUnsavedChangesRef({ hasChanges: form.formState.isDirty, isSaving: save.isPending });

  useFocusOnMount(form.setFocus, 'note');

  return (
    <form
      ref={unsavedChangesRef}
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(event) => void form.handleSubmit((saved) => save.mutate(saved))(event)}
    >
      <StaffMemberFormBody layout={layout}>
        <FieldGroup>
          <Field data-invalid={!!errors.note}>
            <FieldLabel htmlFor={`${id}-note`}>
              {t(draftsWithAi ? 'staff.note.label' : 'staff.note.labelWithoutAi')}
            </FieldLabel>
            <FieldDescription id={`${id}-note-ai`}>
              {t(draftsWithAi ? 'staff.note.aiCopy' : 'staff.note.copyWithoutAi')}
            </FieldDescription>
            <Textarea
              id={`${id}-note`}
              placeholder={t('staff.note.placeholder')}
              aria-invalid={!!errors.note}
              aria-describedby={`${id}-note-ai ${id}-note-count ${id}-note-error`}
              {...form.register('note')}
            />
            <FieldDescription id={`${id}-note-count`} className="text-right tabular-nums">
              {t('staff.note.count', { length: toSavedText(note).length, max: STAFF_MEMBER_NOTE_MAX_LENGTH })}
            </FieldDescription>
            <FieldError id={`${id}-note-error`} errors={[errors.note]} />
            <FieldDescription>{t('staff.note.under18')}</FieldDescription>
          </Field>
        </FieldGroup>
      </StaffMemberFormBody>
      <StaffMemberFormButtons
        layout={layout}
        submitLabel={t('staff.note.submit')}
        isSaving={save.isPending}
        onCancel={onDone}
      />
    </form>
  );
}
