import type { StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { ItemGroup } from '@/shadcn/components/ui/item';
import { useUnavailableEveryWeekOf } from '@/features/unavailable-every-week/queries/unavailable-every-week-queries/unavailable-every-week-queries';
import { AddUnavailableEveryWeekForm } from './add-unavailable-every-week-form/add-unavailable-every-week-form';
import { UnavailableEveryWeekRow } from './unavailable-every-week-row/unavailable-every-week-row';

interface UnavailableEveryWeekEditorProps {
  venueId: string;
  staffMember: StaffMember;
}

export function UnavailableEveryWeekEditor({ venueId, staffMember }: UnavailableEveryWeekEditorProps) {
  const { t } = useTranslation();
  const entries = useUnavailableEveryWeekOf({ venueId, staffMemberId: staffMember.id });

  return (
    <div className="flex flex-col gap-4">
      <h4 className="font-semibold">{t('unavailableEveryWeek.heading')}</h4>
      <p className="text-sm text-muted-foreground">{t('unavailableEveryWeek.explainer', { name: staffMember.name })}</p>
      {entries.length > 0 && (
        <ItemGroup aria-label={t('unavailableEveryWeek.listLabel', { name: staffMember.name })} className="gap-2">
          {entries.map((entry) => (
            <UnavailableEveryWeekRow key={entry.id} venueId={venueId} entry={entry} />
          ))}
        </ItemGroup>
      )}
      <AddUnavailableEveryWeekForm venueId={venueId} staffMember={staffMember} />
    </div>
  );
}
