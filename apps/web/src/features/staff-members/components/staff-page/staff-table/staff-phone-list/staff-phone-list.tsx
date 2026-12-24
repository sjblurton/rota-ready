import type { StaffMember } from '@rota-ready/shared';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { ItemGroup } from '@/components/item-group/item-group';
import { StaffPhoneRow } from './staff-phone-row/staff-phone-row';

interface StaffPhoneListProps {
  venueId: string;
  staffMembers: StaffMember[];
}

export function StaffPhoneList({ venueId, staffMembers }: StaffPhoneListProps) {
  const { t } = useTranslation();
  const listRef = useRef<HTMLDivElement>(null);

  return (
    <ItemGroup ref={listRef} tabIndex={-1} aria-label={t('staff.title')} layout="lines">
      {staffMembers.map((staffMember) => (
        <StaffPhoneRow
          key={staffMember.id}
          venueId={venueId}
          staffMember={staffMember}
          focusList={() => listRef.current?.focus()}
        />
      ))}
    </ItemGroup>
  );
}
