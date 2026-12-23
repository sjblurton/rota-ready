import type { StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { UnavailableEveryWeekList } from '@/features/unavailable-every-week/components/unavailable-every-week-list/unavailable-every-week-list';
import { AddUnavailableEveryWeekForm } from './add-unavailable-every-week-form/add-unavailable-every-week-form';

interface UnavailableEveryWeekEditorProps {
  venueId: string;
  staffMember: StaffMember;
}

export function UnavailableEveryWeekEditor({ venueId, staffMember }: UnavailableEveryWeekEditorProps) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-4">
      <h4 className="font-semibold">{t('unavailableEveryWeek.heading')}</h4>
      <p className="text-sm text-muted-foreground">{t('unavailableEveryWeek.explainer', { name: staffMember.name })}</p>
      <UnavailableEveryWeekList venueId={venueId} staffMember={staffMember} />
      <AddUnavailableEveryWeekForm venueId={venueId} staffMember={staffMember} />
    </div>
  );
}
