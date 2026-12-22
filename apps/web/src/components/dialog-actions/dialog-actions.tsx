import type { ReactNode } from 'react';
import { usePhoneLayout } from '@/hooks/phone-layout/phone-layout';
import { ActionButton, type DialogAction, type MainDialogAction } from './action-button/action-button';
import { DialogClose, DialogFooter } from '@/shadcn/components/ui/dialog';

interface DialogActionsProps {
  main?: MainDialogAction;
  second?: DialogAction;
  more?: DialogAction[];
  openers?: ReactNode;
  isBesideFields?: boolean;
}

export function DialogActions({ main, second, more = [], openers, isBesideFields = false }: DialogActionsProps) {
  const isPhone = usePhoneLayout();
  const hasLeadingActions = more.length > 0 || openers !== undefined;

  return (
    <DialogFooter className={`flex-wrap ${isBesideFields && !isPhone ? 'contents *:w-fit' : ''}`}>
      {hasLeadingActions && (
        <div className={isPhone ? 'contents' : 'mr-auto flex gap-2'}>
          {openers}
          {more.map((action) => (
            <ActionButton key={action.label} action={action} />
          ))}
        </div>
      )}
      {second &&
        (second.onClick ? (
          <ActionButton action={second} />
        ) : (
          <DialogClose asChild>
            <ActionButton action={second} />
          </DialogClose>
        ))}
      {main && <ActionButton action={main} isMain />}
    </DialogFooter>
  );
}
