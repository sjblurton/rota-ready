import { AlertDialogFooter } from './alert-dialog-footer/alert-dialog-footer';
import { LoaderCircleIcon } from 'lucide-react';
import type { MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertDialog } from './alert-dialog/alert-dialog';
import { ApiStatusMessage } from '@/components/api-status-message/api-status-message';
import { apiErrorMessage } from '@/i18n/api-error-message';
import { isApiDown } from '@/lib/api/api';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import {
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/shadcn/components/ui/alert-dialog';
import { useConfirmStore, type ConfirmRequest } from './confirm-store/confirm-store';
import { QuestionContent } from './question-content/question-content';
import { computerQuestionLooks, phoneQuestionLooks } from './question-looks/question-looks';

export function askToConfirm(request: ConfirmRequest) {
  useConfirmStore.getState().ask(request);
}

export function ConfirmDialog() {
  const { t } = useTranslation();
  const { asked, isOpen, isRunning, failure, confirm, close } = useConfirmStore();
  const isPhone = usePhoneLayout();
  const looks = isPhone ? phoneQuestionLooks : computerQuestionLooks;

  function returnFocus(event: Event) {
    event.preventDefault();
    if (!asked || useConfirmStore.getState().isOpen) {
      return;
    }
    const target = asked.opener?.isConnected ? asked.opener : asked.request.focusIfOpenerGone?.();
    target?.focus();
  }

  function confirmAndStayOpen(event: MouseEvent) {
    event.preventDefault();
    if (isRunning) {
      return;
    }
    confirm();
  }

  const request = asked?.request;
  const lines = request?.lines ?? [];
  const confirmLook = request?.kind === 'destructive' ? looks.destructive : looks.confirm;

  return (
    <AlertDialog
      open={isOpen}
      onOpenChange={(isNextOpen) => {
        if (isNextOpen) {
          return;
        }
        if (request?.kind === 'notice') {
          confirm();
          return;
        }
        close();
      }}
    >
      {request && (
        <QuestionContent key={asked.id} onCloseAutoFocus={returnFocus}>
          <AlertDialogHeader className={looks.header}>
            <AlertDialogTitle className={looks.title}>{request.title}</AlertDialogTitle>
            {request.subtitle && <p className="text-sm text-muted-foreground">{request.subtitle}</p>}
            <AlertDialogDescription className={looks.consequence}>{request.consequence}</AlertDialogDescription>
          </AlertDialogHeader>
          {lines.length > 0 && (
            <div className={`max-h-[40dvh] min-w-0 shrink-0 overflow-y-auto break-words ${looks.lines}`}>
              {lines.length === 1 && <p>{lines[0]}</p>}
              {lines.length > 1 && (
                <ul className="flex list-disc flex-col gap-1 pl-5">
                  {lines.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {failure && !isApiDown(failure.error) && (
            <p role="alert" className={`text-destructive ${looks.failure}`}>
              {apiErrorMessage(t, failure.error)}
            </p>
          )}
          <div data-question-api-status className={`empty:hidden ${looks.status}`}>
            <ApiStatusMessage layout="stacked" />
          </div>
          <AlertDialogFooter layout="question">
            {request.kind === 'notice' ? (
              <AlertDialogCancel
                variant="default"
                aria-disabled={isRunning || undefined}
                className={isRunning ? 'opacity-50' : undefined}
                onClick={confirmAndStayOpen}
              >
                {request.confirmLabel}
              </AlertDialogCancel>
            ) : (
              <>
                <AlertDialogCancel>{isRunning ? t('dialog.close') : t('confirm.cancel')}</AlertDialogCancel>
                <AlertDialogAction
                  {...confirmLook}
                  aria-disabled={isRunning || undefined}
                  className={`${confirmLook.className} ${isRunning ? 'opacity-50' : ''}`}
                  onClick={confirmAndStayOpen}
                >
                  {isRunning && <LoaderCircleIcon aria-hidden="true" className="animate-spin" />}
                  {request.confirmLabel}
                </AlertDialogAction>
              </>
            )}
          </AlertDialogFooter>
        </QuestionContent>
      )}
    </AlertDialog>
  );
}
