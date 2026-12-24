import type { StaffMemberToNotify, StaffMemberToUpdate } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { Item } from '@/components/item/item';
import { ItemActions } from '@/components/item-actions/item-actions';
import { ItemContent } from '@/components/item-content/item-content';
import { ItemGroup } from '@/components/item-group/item-group';
import { ItemTitle } from '@/components/item-title/item-title';
import { ShiftUpdateLines } from '../shift-update-lines/shift-update-lines';
import { useCopyStaffLink } from '@/features/staff-links/hooks/copy-staff-link/copy-staff-link';

interface StaffToNotifyListProps {
  timeZone: string;
  staffMembers: (StaffMemberToNotify & Partial<Pick<StaffMemberToUpdate, 'updates'>>)[];
}

export function StaffToNotifyList({ timeZone, staffMembers }: StaffToNotifyListProps) {
  const { t } = useTranslation();
  const copyStaffLink = useCopyStaffLink();

  if (staffMembers.length === 0) {
    return null;
  }

  return (
    <ItemGroup aria-label={t('rota.notify.label')} layout="scrolling-cards">
      {staffMembers.map(({ staffMemberId, name, staffLinkToken, updates = [] }) => (
        <Item key={staffMemberId} role="listitem" variant="outline" size="sm" layout="one-line">
          <ItemContent layout="shrinking">
            <ItemTitle>{name}</ItemTitle>
            <ShiftUpdateLines timeZone={timeZone} updates={updates} />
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
