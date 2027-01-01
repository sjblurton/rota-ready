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
  description: string;
  isSending?: boolean;
  isResult?: boolean;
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

function scrollToTheTop(body: HTMLDivElement | null) {
  const dialog = body?.closest('[role="alertdialog"]');
  if (dialog) {
    dialog.scrollTop = 0;
  }
}

export function NotifyDialogContent({
  title,
  weekStart,
  today,
  description,
  isSending = false,
  isResult = false,
  children,
  buttons,
}: NotifyDialogContentProps) {
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();

  return (
    <DialogContent
      role="alertdialog"
      size="medium"
      closeDisabled={isSending}
      onInteractOutside={stayOpen}
      onOpenAutoFocus={focusTheDialog}
    >
      <DialogHeader space="roomy">
        <DialogTitle>{isPhone ? title.phone : title.computer}</DialogTitle>
        {isPhone && (
          <p className="text-sm text-muted-foreground">
            {t('rota.phone.weekRange', formatWeekRange(weekStart, { today }))}
          </p>
        )}
      </DialogHeader>
      <DialogBody key={String(isResult)} ref={isResult ? scrollToTheTop : undefined} space="roomy">
        <DialogDescription look="lead">{description}</DialogDescription>
        {children}
      </DialogBody>
      <DialogFooter space="roomy" pinned={isResult}>
        {buttons}
      </DialogFooter>
    </DialogContent>
  );
}
