import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { staffLinkQuery } from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';
import type { StaffMemberRef } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';

export function useStaffLinkDialog(ref: StaffMemberRef) {
  const [open, setOpen] = useState(false);
  const staffLink = useQuery({ ...staffLinkQuery(ref), enabled: open });

  return { open, setOpen, staffLink };
}
