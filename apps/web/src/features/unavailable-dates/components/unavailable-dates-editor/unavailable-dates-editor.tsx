import type { StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { ItemGroup } from '@/shadcn/components/ui/item';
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
        <ItemGroup aria-label={t('unavailableDates.listLabel', { name: staffMember.name })} className="gap-2">
          {unavailableDates.map((unavailableDate) => (
            <UnavailableDateRow key={unavailableDate.id} venueId={venueId} unavailableDate={unavailableDate} />
          ))}
        </ItemGroup>
      )}
      <AddUnavailableDateForm venueId={venueId} staffMember={staffMember} />
    </div>
  );
}
