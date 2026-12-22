import type { ReactNode } from 'react';
import { usePhoneLayout } from '@/hooks/phone-layout/phone-layout';
import { ActionButton, type DialogAction, type MainDialogAction } from './action-button/action-button';
import { DialogClose, DialogFooter } from '@/shadcn/components/ui/dialog';

interface DialogActionsProps {
  main?: MainDialogAction;
  mainOpener?: ReactNode;
  second?: DialogAction;
  more?: DialogAction[];
  openers?: ReactNode;
  isBesideFields?: boolean;
}

export function DialogActions({
  main,
  mainOpener,
  second,
  more = [],
  openers,
  isBesideFields = false,
}: DialogActionsProps) {
  const isPhone = usePhoneLayout();
  const hasExtras = more.length > 0 || openers !== undefined;
  const extras = hasExtras && (
    <div className={isPhone ? 'flex flex-col gap-3 [&_button]:min-h-12 [&_button]:w-full' : 'mr-auto flex gap-2'}>
      {openers}
      {more.map((action) => (
        <ActionButton key={action.label} action={action} />
      ))}
    </div>
  );
  const bar = (
    <DialogFooter className={`flex-wrap ${isBesideFields && !isPhone ? 'contents *:w-fit' : ''}`}>
      {!isPhone && extras}
      {second &&
        (second.onClick ? (
          <ActionButton action={second} />
        ) : (
          <DialogClose asChild>
            <ActionButton action={second} />
          </DialogClose>
        ))}
      {mainOpener && (
        <div data-action="main-opener" className="contents">
          {mainOpener}
        </div>
      )}
      {main && <ActionButton action={main} isMain />}
    </DialogFooter>
  );

  if (isPhone) {
    return (
      <>
        {extras}
        {bar}
      </>
    );
  }
  return bar;
}
