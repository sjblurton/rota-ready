import { planAllows } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { staffMembersQuery } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';

function useStaffLimit(venueId: string) {
  const { data: staffMembers } = useSuspenseQuery(staffMembersQuery(venueId));
  const { data: venue } = useSuspenseQuery(venueQuery(venueId));
  const placesLeft = planAllows[venue.plan].staffMemberLimit - staffMembers.length;
  return { isAtLimit: placesLeft <= 0, isLastPlace: placesLeft === 1 };
}

function useStaffList() {
  const [departmentId, setDepartmentId] = useState('');
  const phoneListRef = useRef<HTMLDivElement>(null);

  return {
    departmentId,
    setDepartmentId,
    phoneListRef,
    showAllDepartments: () => setDepartmentId(''),
    focusPhoneList: () => phoneListRef.current?.focus(),
  };
}

export function useStaffPage(venueId: string) {
  const limit = useStaffLimit(venueId);
  const list = useStaffList();
  const isPhone = usePhoneLayout();
  return { ...limit, ...list, isPhone };
}
