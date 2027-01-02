import type { StaffMember } from '@rota-ready/shared';
import { FormProvider } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FieldGroup } from '@/shadcn/components/ui/field';
import { StaffMemberContactFields } from '@/features/staff-members/components/staff-member-contact-fields/staff-member-contact-fields';
import { StaffMemberFormBody } from '../staff-member-form-body/staff-member-form-body';
import {
  StaffMemberFormButtons,
  type StaffMemberFormLayout,
} from '../staff-member-form-buttons/staff-member-form-buttons';
import { useStaffMemberDetailsForm } from './use-staff-member-details-form';

interface StaffMemberDetailsFormProps {
  venueId: string;
  staffMember: StaffMember;
  layout: StaffMemberFormLayout;
  onDone: () => void;
}

export function StaffMemberDetailsForm({ venueId, staffMember, layout, onDone }: StaffMemberDetailsFormProps) {
  const { t } = useTranslation();
  const { form, saveDetails, isSaving, unsavedChangesRef } = useStaffMemberDetailsForm({
    venueId,
    staffMember,
    onDone,
  });

  return (
    <FormProvider {...form}>
      <form
        ref={unsavedChangesRef}
        noValidate
        className="flex flex-col gap-6"
        onSubmit={(event) => void form.handleSubmit(saveDetails)(event)}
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
          isSaving={isSaving}
          onCancel={onDone}
        />
      </form>
    </FormProvider>
  );
}
