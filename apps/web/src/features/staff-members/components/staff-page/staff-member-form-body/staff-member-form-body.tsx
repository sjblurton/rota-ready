import type { ReactNode } from 'react';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import type { StaffMemberFormLayout } from '@/features/staff-members/components/staff-page/staff-member-form-buttons/staff-member-form-buttons';

interface StaffMemberFormBodyProps {
  layout: StaffMemberFormLayout;
  children: ReactNode;
}

export function StaffMemberFormBody({ layout, children }: StaffMemberFormBodyProps) {
  if (layout === 'dialog') {
    return <DialogBody className="gap-6">{children}</DialogBody>;
  }
  return children;
}
