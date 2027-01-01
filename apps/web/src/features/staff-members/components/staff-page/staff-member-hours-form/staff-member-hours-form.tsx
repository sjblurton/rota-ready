import { staffMemberHoursSchema, type StaffMember, type StaffMemberHours } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormProvider, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FieldGroup } from '@/shadcn/components/ui/field';
import { StaffMemberFormBody } from '../staff-member-form-body/staff-member-form-body';
import {
  StaffMemberFormButtons,
  type StaffMemberFormLayout,
} from '../staff-member-form-buttons/staff-member-form-buttons';
import { useFocusOnMount } from '@/lib/use-focus-on-mount/use-focus-on-mount';
import { HoursNotSaved } from './hours-not-saved/hours-not-saved';
import { useSaveHours } from './use-save-hours/use-save-hours';
import { WeeklyHoursField } from './weekly-hours-field/weekly-hours-field';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';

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
  const form = useForm<StaffMemberHours>({
    resolver: zodResolver(staffMemberHoursSchema),
    defaultValues: { targetHours: staffMember.targetHours, maximumHours: staffMember.maximumHours },
  });
  const { saveHours, isSaving, isNotSaved } = useSaveHours({ venueId, staffMember, form, onDone });
  const unsavedChangesRef = useUnsavedChangesRef({ hasChanges: form.formState.isDirty, isSaving });

  useFocusOnMount(form.setFocus, 'targetHours');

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
