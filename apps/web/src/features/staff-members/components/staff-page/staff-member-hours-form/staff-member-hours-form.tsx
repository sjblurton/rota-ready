import type { StaffMember } from '@rota-ready/shared';
import { FormProvider } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FieldGroup } from '@/shadcn/components/ui/field';
import { StaffMemberFormBody } from '../staff-member-form-body/staff-member-form-body';
import {
  StaffMemberFormButtons,
  type StaffMemberFormLayout,
} from '../staff-member-form-buttons/staff-member-form-buttons';
import { HoursNotSaved } from './hours-not-saved/hours-not-saved';
import { useStaffMemberHoursForm } from './use-staff-member-hours-form/use-staff-member-hours-form';
import { WeeklyHoursField } from './weekly-hours-field/weekly-hours-field';

interface StaffMemberHoursFormProps {
  venueId: string;
  staffMember: StaffMember;
  draftsWithAi: boolean;
  layout: StaffMemberFormLayout;
  onDone: () => void;
}

export function StaffMemberHoursForm({
  venueId,
  staffMember,
  draftsWithAi,
  layout,
  onDone,
}: StaffMemberHoursFormProps) {
  const { t } = useTranslation();
  const { form, saveHours, isSaving, isNotSaved, unsavedChangesRef } = useStaffMemberHoursForm({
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
        onSubmit={(event) => void form.handleSubmit(saveHours)(event)}
      >
        <StaffMemberFormBody layout={layout}>
          <FieldGroup>
            <p className="text-sm text-muted-foreground">{t('staff.hours.explainer')}</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <WeeklyHoursField
                name="targetHours"
                label={t('staff.hours.target')}
                description={t(
                  draftsWithAi ? 'staff.hours.targetDescription' : 'staff.hours.targetDescriptionWithoutAi',
                )}
              />
              <WeeklyHoursField
                name="maximumHours"
                label={t('staff.hours.maximum')}
                description={t(
                  draftsWithAi ? 'staff.hours.maximumDescription' : 'staff.hours.maximumDescriptionWithoutAi',
                )}
              />
            </div>
          </FieldGroup>
          {layout === 'dialog' && isNotSaved && <HoursNotSaved />}
        </StaffMemberFormBody>
        <StaffMemberFormButtons
          layout={layout}
          submitLabel={t('staff.hours.submit')}
          isSaving={isSaving}
          onCancel={onDone}
        />
        {layout === 'accordion' && isNotSaved && <HoursNotSaved />}
      </form>
    </FormProvider>
  );
}
