import type { StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { ItemGroup } from '@/shadcn/components/ui/item';
import { StaffPhoneRow } from './staff-phone-row/staff-phone-row';

interface StaffPhoneListProps {
  venueId: string;
  staffMembers: StaffMember[];
}

export function StaffPhoneList({ venueId, staffMembers }: StaffPhoneListProps) {
  const { t } = useTranslation();

  return (
    <ItemGroup aria-label={t('staff.title')} className="gap-0 divide-y border-y">
      {staffMembers.map((staffMember) => (
        <StaffPhoneRow key={staffMember.id} venueId={venueId} staffMember={staffMember} />
      ))}
    </ItemGroup>
  );
}
