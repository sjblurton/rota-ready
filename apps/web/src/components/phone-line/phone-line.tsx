import type { ReactNode } from 'react';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { Dialog } from '@/components/dialog/dialog';
import { Item } from '@/components/item/item';
import { PageRowButton } from '@/components/page-row-button/page-row-button';
import { LeaveGuardContext } from '@/lib/leave-guard-context/leave-guard-context';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';
import { usePhoneLine } from '@/lib/use-phone-line/use-phone-line';

type PhoneLineProps = {
  heading: string;
  summary: string;
  title: string;
  isSaving: boolean;
  children: (close: () => void) => ReactNode;
};

export function PhoneLine({ heading, summary, title, isSaving, children }: PhoneLineProps) {
  const line = usePhoneLine(isSaving);

  return (
    <Item role="listitem" layout="page-row">
      <Dialog open={line.isOpen} onOpenChange={line.changeOpen}>
        <DialogTrigger asChild>
          <PageRowButton heading={heading} summary={summary} />
        </DialogTrigger>
        <DialogContent aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
          </DialogHeader>
          <LeaveGuardContext value={line.leaveGuard}>{children(line.close)}</LeaveGuardContext>
        </DialogContent>
      </Dialog>
    </Item>
  );
}
