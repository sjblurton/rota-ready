import type { StaffMemberToNotify, StaffMemberToUpdate } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { Item, ItemActions, ItemContent, ItemGroup, ItemTitle } from '@/shadcn/components/ui/item';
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
    <ItemGroup aria-label={t('rota.notify.label')} className="max-h-[50vh] gap-2 overflow-y-auto">
      {staffMembers.map(({ staffMemberId, name, staffLinkToken, updates = [] }) => (
        <Item key={staffMemberId} role="listitem" variant="outline" size="sm" className="flex-nowrap">
          <ItemContent className="min-w-0">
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
