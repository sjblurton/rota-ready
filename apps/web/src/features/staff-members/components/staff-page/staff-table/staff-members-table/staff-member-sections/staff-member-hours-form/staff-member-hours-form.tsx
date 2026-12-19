import { staffMemberHoursSchema, type StaffMember, type StaffMemberHours } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormProvider, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { FieldGroup } from '@/shadcn/components/ui/field';
import { useSetStaffMemberHours } from '@/features/staff-members/queries/staff-member-mutations/staff-member-mutations';
import { useFocusOnMount } from '@/lib/use-focus-on-mount/use-focus-on-mount';
import { WeeklyHoursField } from './weekly-hours-field/weekly-hours-field';

interface StaffMemberHoursFormProps {
  venueId: string;
  staffMember: StaffMember;
  draftsWithAi: boolean;
  onDone: () => void;
}

export function StaffMemberHoursForm({ venueId, staffMember, draftsWithAi, onDone }: StaffMemberHoursFormProps) {
  const { t } = useTranslation();
  const form = useForm<StaffMemberHours>({
    resolver: zodResolver(staffMemberHoursSchema),
    defaultValues: { targetHours: staffMember.targetHours, maximumHours: staffMember.maximumHours },
  });
  const save = useSetStaffMemberHours({ venueId, staffMemberId: staffMember.id }, { onSuccess: onDone });

  useFocusOnMount(form.setFocus, 'targetHours');

  return (
    <FormProvider {...form}>
      <form
        noValidate
        className="flex flex-col gap-6"
        onSubmit={(event) => void form.handleSubmit((hours) => save.mutate(hours))(event)}
      >
        <FieldGroup>
          <p className="text-sm text-muted-foreground">{t('staff.hours.explainer')}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <WeeklyHoursField
              name="targetHours"
              label={t('staff.hours.target')}
              description={t(draftsWithAi ? 'staff.hours.targetDescription' : 'staff.hours.targetDescriptionWithoutAi')}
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
        <div className="flex gap-2">
          <Button type="submit" disabled={save.isPending}>
            {t('staff.hours.submit')}
          </Button>
          <Button type="button" variant="outline" onClick={onDone}>
            {t('staff.sections.cancel')}
          </Button>
        </div>
      </form>
    </FormProvider>
  );
}
