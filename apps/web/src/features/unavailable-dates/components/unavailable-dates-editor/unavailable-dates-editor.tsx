import type { StaffMember } from '@rota-ready/shared';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { UnavailableDateList } from './unavailable-date-list/unavailable-date-list';
import { AddUnavailableDateForm } from './add-unavailable-date-form/add-unavailable-date-form';

interface UnavailableDatesEditorProps {
  venueId: string;
  staffMember: StaffMember;
}

export function UnavailableDatesEditor({ venueId, staffMember }: UnavailableDatesEditorProps) {
  const { t } = useTranslation();
  const headingRef = useRef<HTMLHeadingElement>(null);

  return (
    <div className="flex flex-col gap-4">
      <h4 ref={headingRef} tabIndex={-1} className="font-semibold">
        {t('unavailableDates.onDatesHeading')}
      </h4>
      <p className="text-sm text-muted-foreground">{t('unavailableDates.explainer', { name: staffMember.name })}</p>
      <UnavailableDateList venueId={venueId} staffMember={staffMember} headingRef={headingRef} />
      <AddUnavailableDateForm venueId={venueId} staffMember={staffMember} />
    </div>
  );
}
