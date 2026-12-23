import { XIcon } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { SheetClose, SheetContent } from '@/shadcn/components/ui/sheet';
import { useSideSheetFocusReturn } from './use-side-sheet-focus-return';

const sheetLayout = [
  'data-[side=right]:w-[32rem] data-[side=right]:sm:max-w-none',
  'data-open:animate-none data-closed:animate-none',
  '**:data-[slot=sheet-header]:pr-12',
].join(' ');

interface SideSheetContentProps {
  onCloseAutoFocus?: ComponentProps<typeof SheetContent>['onCloseAutoFocus'];
  children: ReactNode;
}

export function SideSheetContent({ onCloseAutoFocus, children }: SideSheetContentProps) {
  const { t } = useTranslation();
  const returnFocus = useSideSheetFocusReturn(onCloseAutoFocus);

  return (
    <SheetContent
      side="right"
      showCloseButton={false}
      className={sheetLayout}
      onInteractOutside={(event) => event.preventDefault()}
      onCloseAutoFocus={returnFocus}
    >
      {children}
      <SheetClose asChild>
        <Button variant="ghost" size="icon-sm" className="absolute top-3 right-3">
          <XIcon aria-hidden="true" />
          <span className="sr-only">{t('dialog.close')}</span>
        </Button>
      </SheetClose>
    </SheetContent>
  );
}
