import { LoaderCircleIcon } from 'lucide-react';
import type { MouseEvent, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertDialog } from '@/components/alert-dialog/alert-dialog';
import { apiErrorMessage } from '@/i18n/api-error-message';
import { isApiDown } from '@/lib/api/api';
import {
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/shadcn/components/ui/alert-dialog';
import { useConfirmStore, type ConfirmRequest } from './confirm-store/confirm-store';

export function askToConfirm(request: ConfirmRequest) {
  useConfirmStore.getState().ask(request);
}

export function ConfirmDialogProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { asked, isOpen, isRunning, failure, confirm, close } = useConfirmStore();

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
    confirm();
  }

  const request = asked?.request;
  const lines = request?.lines ?? [];

  return (
    <>
      {children}
      <AlertDialog
        open={isOpen}
        onOpenChange={(isNextOpen) => {
          if (isNextOpen) {
            return;
          }
          if (request?.isAcknowledgement) {
            confirm();
            return;
          }
          close();
        }}
      >
        {request && (
          <AlertDialogContent key={asked.id} onCloseAutoFocus={returnFocus}>
            <AlertDialogHeader>
              <AlertDialogTitle>{request.title}</AlertDialogTitle>
              <AlertDialogDescription>{request.consequence}</AlertDialogDescription>
            </AlertDialogHeader>
            {lines.length > 0 && (
              <div className="max-h-[40dvh] min-w-0 overflow-y-auto text-sm break-words">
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
              <p role="alert" className="text-sm text-destructive">
                {apiErrorMessage(t, failure.error)}
              </p>
            )}
            <AlertDialogFooter>
              {request.isAcknowledgement ? (
                <AlertDialogCancel variant="default" disabled={isRunning} onClick={confirmAndStayOpen}>
                  {request.confirmLabel}
                </AlertDialogCancel>
              ) : (
                <>
                  <AlertDialogCancel>{isRunning ? t('dialog.close') : t('confirm.cancel')}</AlertDialogCancel>
                  <AlertDialogAction
                    variant={request.isDestructive ? 'destructive' : 'default'}
                    disabled={isRunning}
                    onClick={confirmAndStayOpen}
                  >
                    {isRunning && <LoaderCircleIcon aria-hidden="true" className="animate-spin" />}
                    {request.confirmLabel}
                  </AlertDialogAction>
                </>
              )}
            </AlertDialogFooter>
          </AlertDialogContent>
        )}
      </AlertDialog>
    </>
  );
}
