import { staffMemberContactSchema, type StaffMember, type StaffMemberContact } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormProvider, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FieldGroup } from '@/shadcn/components/ui/field';
import { StaffMemberContactFields } from '@/features/staff-members/components/staff-member-contact-fields/staff-member-contact-fields';
import { useEditStaffMemberContact } from '@/features/staff-members/queries/staff-member-mutations/staff-member-mutations';
import { StaffMemberFormBody } from '../staff-member-form-body/staff-member-form-body';
import {
  StaffMemberFormButtons,
  type StaffMemberFormLayout,
} from '../staff-member-form-buttons/staff-member-form-buttons';
import { useFocusOnMount } from '@/lib/use-focus-on-mount/use-focus-on-mount';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';

interface StaffMemberDetailsFormProps {
  venueId: string;
  staffMember: StaffMember;
  layout: StaffMemberFormLayout;
  onDone: () => void;
}

export function StaffMemberDetailsForm({ venueId, staffMember, layout, onDone }: StaffMemberDetailsFormProps) {
  const { t } = useTranslation();
  const form = useForm({
    resolver: zodResolver(staffMemberContactSchema),
    defaultValues: {
      name: staffMember.name,
      email: staffMember.email ?? '',
      phone: staffMember.phone ?? '',
    },
  });
  const edit = useEditStaffMemberContact({ venueId, staffMemberId: staffMember.id }, { form, onSuccess: onDone });
  const unsavedChangesRef = useUnsavedChangesRef({ hasChanges: form.formState.isDirty, isSaving: edit.isPending });

  useFocusOnMount(form.setFocus, 'name');

  function onSubmit(contact: StaffMemberContact) {
    edit.mutate(contact);
  }

  return (
    <FormProvider {...form}>
      <form
        ref={unsavedChangesRef}
        noValidate
        className="flex flex-col gap-6"
        onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}
      >
        <StaffMemberFormBody layout={layout}>
          <FieldGroup>
            <div className="grid gap-4 sm:grid-cols-3">
              <StaffMemberContactFields />
            </div>
          </FieldGroup>
        </StaffMemberFormBody>
        <StaffMemberFormButtons
          layout={layout}
          submitLabel={t('staff.details.submit')}
          isSaving={edit.isPending}
          onCancel={onDone}
        />
      </form>
    </FormProvider>
  );
}
