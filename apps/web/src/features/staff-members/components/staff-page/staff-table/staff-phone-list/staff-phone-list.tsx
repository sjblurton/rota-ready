import type { StaffMember } from '@rota-ready/shared';
import type { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { ItemGroup } from '@/shadcn/components/ui/item';
import { StaffPhoneRow } from './staff-phone-row/staff-phone-row';

interface StaffPhoneListProps {
  venueId: string;
  staffMembers: StaffMember[];
  listRef: RefObject<HTMLDivElement | null>;
}

export function StaffPhoneList({ venueId, staffMembers, listRef }: StaffPhoneListProps) {
  const { t } = useTranslation();

  return (
    <ItemGroup ref={listRef} tabIndex={-1} aria-label={t('staff.title')} className="gap-0 divide-y border-y">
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
