import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { staffLinkQuery } from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';
import type { StaffMemberRef } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';

export function useStaffLinkDialog(ref: StaffMemberRef) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const staffLink = useQuery({ ...staffLinkQuery(ref), enabled: open });

  function onOpenChange(isOpening: boolean) {
    if (isOpening) {
      void queryClient.resetQueries({ queryKey: staffLinkQuery(ref).queryKey });
    }
    setOpen(isOpening);
  }

  return { open, onOpenChange, staffLink };
}
