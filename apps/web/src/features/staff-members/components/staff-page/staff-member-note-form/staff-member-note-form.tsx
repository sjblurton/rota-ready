import { STAFF_MEMBER_NOTE_MAX_LENGTH, toSavedText, type StaffMember } from '@rota-ready/shared';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/shadcn/components/ui/field';
import { Textarea } from '@/components/textarea/textarea';
import { StaffMemberFormBody } from '../staff-member-form-body/staff-member-form-body';
import {
  StaffMemberFormButtons,
  type StaffMemberFormLayout,
} from '../staff-member-form-buttons/staff-member-form-buttons';
import { useStaffMemberNoteForm } from './use-staff-member-note-form';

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
  const { form, note, saveNote, isSaving, unsavedChangesRef } = useStaffMemberNoteForm({
    venueId,
    staffMember,
    onDone,
  });
  const { errors } = form.formState;

  return (
    <form
      ref={unsavedChangesRef}
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(event) => void form.handleSubmit(saveNote)(event)}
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
        isSaving={isSaving}
        onCancel={onDone}
      />
    </form>
  );
}
