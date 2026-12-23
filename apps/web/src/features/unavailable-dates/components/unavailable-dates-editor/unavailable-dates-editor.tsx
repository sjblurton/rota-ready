import type { StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { UnavailableDateList } from '@/features/unavailable-dates/components/unavailable-date-list/unavailable-date-list';
import { AddUnavailableDateForm } from './add-unavailable-date-form/add-unavailable-date-form';

interface UnavailableDatesEditorProps {
  venueId: string;
  staffMember: StaffMember;
}

export function UnavailableDatesEditor({ venueId, staffMember }: UnavailableDatesEditorProps) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-4">
      <h4 className="font-semibold">{t('unavailableDates.onDatesHeading')}</h4>
      <p className="text-sm text-muted-foreground">{t('unavailableDates.explainer', { name: staffMember.name })}</p>
      <UnavailableDateList venueId={venueId} staffMember={staffMember} />
      <AddUnavailableDateForm venueId={venueId} staffMember={staffMember} />
    </div>
  );
}
