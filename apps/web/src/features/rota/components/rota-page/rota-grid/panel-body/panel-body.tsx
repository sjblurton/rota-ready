import type { ReactNode } from 'react';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { SideSheetBody } from '@/components/side-sheet-body/side-sheet-body';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';

export function PanelBody({ children }: { children: ReactNode }) {
  const isPhone = usePhoneLayout();

  if (!isPhone) {
    return <SideSheetBody>{children}</SideSheetBody>;
  }
  return <DialogBody className="gap-6">{children}</DialogBody>;
}
