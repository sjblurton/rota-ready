import type { ReactNode } from 'react';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { DialogFooterLine } from '@/components/dialog-footer-line/dialog-footer-line';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { ShiftRemovedMessage } from './shift-removed-message/shift-removed-message';

interface AskForCoverLayoutProps {
  fields: ReactNode;
  buttons: ReactNode;
  isShiftRemoved: boolean;
}

export function AskForCoverLayout({ fields, buttons, isShiftRemoved }: AskForCoverLayoutProps) {
  const isPhone = usePhoneLayout();
  const message = isShiftRemoved && <ShiftRemovedMessage />;
  const [underFields, underButtons] = isPhone ? [message, false] : [false, message];

  return (
    <>
      <DialogBody>
        {fields}
        {underFields}
      </DialogBody>
      <DialogFooter>
        {buttons}
        {underButtons && <DialogFooterLine>{underButtons}</DialogFooterLine>}
      </DialogFooter>
    </>
  );
}
