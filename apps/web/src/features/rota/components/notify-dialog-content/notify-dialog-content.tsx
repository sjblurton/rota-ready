import { formatWeekRange } from '@rota-ready/shared';
import type { PointerEvent, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';

interface NotifyDialogContentProps {
  title: { phone: string; computer: string };
  weekStart: string;
  today: string;
  departmentName?: string | undefined;
  description: string;
  children: ReactNode;
  buttons: ReactNode;
}

function stayOpen(event: Event | PointerEvent) {
  event.preventDefault();
}

function focusTheDialog(event: Event) {
  event.preventDefault();
  if (event.currentTarget instanceof HTMLElement) {
    event.currentTarget.focus();
  }
}

export function NotifyDialogContent({
  title,
  weekStart,
  today,
  departmentName,
  description,
  children,
  buttons,
}: NotifyDialogContentProps) {
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();
  const dates = t('rota.phone.weekRange', formatWeekRange(weekStart, { today }));
  const shownDates = isPhone ? dates : undefined;
  const rotaLine = departmentName ? t('rota.notify.rota', { department: departmentName, dates }) : shownDates;

  return (
    <DialogContent role="alertdialog" size="medium" onInteractOutside={stayOpen} onOpenAutoFocus={focusTheDialog}>
      <DialogHeader space="roomy">
        <DialogTitle>{isPhone ? title.phone : title.computer}</DialogTitle>
        {rotaLine && <p className="text-sm text-muted-foreground">{rotaLine}</p>}
      </DialogHeader>
      <DialogBody space="roomy">
        <DialogDescription look="lead">{description}</DialogDescription>
        {children}
      </DialogBody>
      <DialogFooter space="roomy">{buttons}</DialogFooter>
    </DialogContent>
  );
}
