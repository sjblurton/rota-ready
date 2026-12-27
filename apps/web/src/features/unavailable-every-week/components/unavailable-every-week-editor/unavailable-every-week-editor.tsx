import type { StaffMember } from '@rota-ready/shared';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { UnavailableEveryWeekList } from './unavailable-every-week-list/unavailable-every-week-list';
import { AddUnavailableEveryWeekForm } from './add-unavailable-every-week-form/add-unavailable-every-week-form';

interface UnavailableEveryWeekEditorProps {
  venueId: string;
  staffMember: StaffMember;
}

export function UnavailableEveryWeekEditor({ venueId, staffMember }: UnavailableEveryWeekEditorProps) {
  const { t } = useTranslation();
  const headingRef = useRef<HTMLHeadingElement>(null);

  return (
    <div className="flex flex-col gap-4">
      <h4 ref={headingRef} tabIndex={-1} className="font-semibold">
        {t('unavailableEveryWeek.heading')}
      </h4>
      <p className="text-sm text-muted-foreground">{t('unavailableEveryWeek.explainer', { name: staffMember.name })}</p>
      <UnavailableEveryWeekList venueId={venueId} staffMember={staffMember} headingRef={headingRef} />
      <AddUnavailableEveryWeekForm venueId={venueId} staffMember={staffMember} />
    </div>
  );
}
