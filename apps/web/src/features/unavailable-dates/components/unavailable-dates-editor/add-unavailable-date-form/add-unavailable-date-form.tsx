import type { StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { UnavailableClashList } from '@/features/unavailable-dates/components/unavailable-clash-list/unavailable-clash-list';
import { UnavailableDateFields } from '@/features/unavailable-dates/components/unavailable-date-fields/unavailable-date-fields';
import { useAddUnavailableDateForm } from './use-add-unavailable-date-form';

interface AddUnavailableDateFormProps {
  venueId: string;
  staffMember: StaffMember;
}

export function AddUnavailableDateForm({ venueId, staffMember }: AddUnavailableDateFormProps) {
  const { t } = useTranslation();
  const { form, unsavedChangesRef, add, submit } = useAddUnavailableDateForm({
    venueId,
    staffMemberId: staffMember.id,
  });

  return (
    <form ref={unsavedChangesRef} noValidate className="flex flex-col gap-4" onSubmit={(event) => void submit(event)}>
      <UnavailableDateFields form={form} />
      <Button type="submit" variant="outline" className="self-start" disabled={add.isPending}>
        {t('unavailableDates.add')}
      </Button>
      <UnavailableClashList
        venueId={venueId}
        staffMemberName={staffMember.name}
        clashingShifts={add.data?.clashingShifts}
      />
    </form>
  );
}
