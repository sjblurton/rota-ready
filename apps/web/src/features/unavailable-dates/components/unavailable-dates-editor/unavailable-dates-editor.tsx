import type { StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { useUnavailableDatesOf } from '@/features/unavailable-dates/queries/unavailable-date-queries/unavailable-date-queries';
import { AddUnavailableDateForm } from './add-unavailable-date-form/add-unavailable-date-form';
import { UnavailableDateRow } from './unavailable-date-row/unavailable-date-row';

interface UnavailableDatesEditorProps {
  venueId: string;
  staffMember: StaffMember;
}

export function UnavailableDatesEditor({ venueId, staffMember }: UnavailableDatesEditorProps) {
  const { t } = useTranslation();
  const unavailableDates = useUnavailableDatesOf({ venueId, staffMemberId: staffMember.id });

  return (
    <div className="flex flex-col gap-4">
      <h4 className="font-semibold">{t('unavailableDates.onDatesHeading')}</h4>
      <p className="text-sm text-muted-foreground">{t('unavailableDates.explainer', { name: staffMember.name })}</p>
      {unavailableDates.length > 0 && (
        <ul
          aria-label={t('unavailableDates.listLabel', { name: staffMember.name })}
          className="divide-y rounded-md border"
        >
          {unavailableDates.map((unavailableDate) => (
            <UnavailableDateRow key={unavailableDate.id} venueId={venueId} unavailableDate={unavailableDate} />
          ))}
        </ul>
      )}
      <AddUnavailableDateForm venueId={venueId} staffMember={staffMember} />
    </div>
  );
}
