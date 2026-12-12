import {
  formatDate,
  shiftUpdateKind,
  type ShiftUpdate,
  type StaffMemberToNotify,
  type StaffMemberToUpdate,
} from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from '@/shadcn/components/ui/item';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useShiftTimesFormat } from '@/features/rota/hooks/shift-times-format/shift-times-format';
import { useCopyStaffLink } from '@/features/staff-links/hooks/copy-staff-link/copy-staff-link';

interface StaffToNotifyListProps {
  rotaRef: RotaRef;
  staffMembers: (StaffMemberToNotify & Partial<Pick<StaffMemberToUpdate, 'updates'>>)[];
}

export function StaffToNotifyList({ rotaRef, staffMembers }: StaffToNotifyListProps) {
  const { t } = useTranslation();
  const { timeZone } = useRotaWeek(rotaRef);
  const copyStaffLink = useCopyStaffLink();
  const shiftTimes = useShiftTimesFormat(timeZone);

  function describe(update: ShiftUpdate) {
    const day = formatDate(new Date(update.startsAt), { timeZone });
    const times = shiftTimes.times(update);
    if (update.kind !== shiftUpdateKind.changed) return t(`rota.notify.update.${update.kind}`, { day, times });
    const previousTimes = shiftTimes.previousTimes(update.previous, update.startsAt);
    return t('rota.notify.update.changed', { day, times, previousTimes });
  }

  if (staffMembers.length === 0) return null;

  return (
    <ItemGroup aria-label={t('rota.notify.label')} className="max-h-[50vh] gap-2 overflow-y-auto">
      {staffMembers.map(({ staffMemberId, name, staffLinkToken, updates = [] }) => (
        <Item key={staffMemberId} role="listitem" variant="outline" size="sm" className="flex-nowrap">
          <ItemContent className="min-w-0">
            <ItemTitle>{name}</ItemTitle>
            {updates.map((update) => (
              <ItemDescription key={`${update.kind}-${update.startsAt}`} className="tabular-nums">
                {describe(update)}
              </ItemDescription>
            ))}
          </ItemContent>
          <ItemActions>
            <Button
              variant="outline"
              size="sm"
              aria-label={t('rota.notify.copyLabel', { name })}
              onClick={() => void copyStaffLink(staffLinkToken)}
            >
              {t('staffLink.copy')}
            </Button>
          </ItemActions>
        </Item>
      ))}
    </ItemGroup>
  );
}
