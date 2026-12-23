import type { StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { UnavailableClashList } from '@/features/unavailable-dates/components/unavailable-clash-list/unavailable-clash-list';
import { UnavailableEveryWeekFields } from '@/features/unavailable-every-week/components/unavailable-every-week-fields/unavailable-every-week-fields';
import { useAddUnavailableEveryWeekForm } from './use-add-unavailable-every-week-form';

interface AddUnavailableEveryWeekFormProps {
  venueId: string;
  staffMember: StaffMember;
}

export function AddUnavailableEveryWeekForm({ venueId, staffMember }: AddUnavailableEveryWeekFormProps) {
  const { t } = useTranslation();
  const { form, unsavedChangesRef, add, submit } = useAddUnavailableEveryWeekForm({
    venueId,
    staffMemberId: staffMember.id,
  });

  return (
    <form ref={unsavedChangesRef} noValidate className="flex flex-col gap-4" onSubmit={(event) => void submit(event)}>
      <UnavailableEveryWeekFields form={form} />
      <Button type="submit" variant="outline" className="self-start" disabled={add.isPending}>
        {t('unavailableEveryWeek.add')}
      </Button>
      <UnavailableClashList
        venueId={venueId}
        staffMemberName={staffMember.name}
        clashingShifts={add.data?.clashingShifts}
      />
    </form>
  );
}
