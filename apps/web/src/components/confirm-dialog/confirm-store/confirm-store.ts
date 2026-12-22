import { toast } from 'sonner';
import { create } from 'zustand';
import { i18n } from '@/i18n/i18n';
import { apiErrorMessage } from '@/i18n/api-error-message';
import { isApiDown } from '@/lib/api/api';

export interface ConfirmRequest {
  title: string;
  consequence: string;
  lines?: string[];
  confirmLabel: string;
  isDestructive?: boolean;
  isAcknowledgement?: boolean;
  onConfirm: () => Promise<unknown>;
}

interface AskedConfirm {
  id: number;
  request: ConfirmRequest;
  opener: HTMLElement | null;
}

interface ConfirmState {
  asked: AskedConfirm | null;
  isOpen: boolean;
  isRunning: boolean;
  failure: { error: unknown } | null;
  ask: (request: ConfirmRequest) => void;
  confirm: () => void;
  close: () => void;
}

function focusedElement() {
  return document.activeElement instanceof HTMLElement ? document.activeElement : null;
}

function sayNotDone(request: ConfirmRequest, error: unknown) {
  const t = i18n.getFixedT(null, 'translation');
  toast.error(t('confirm.notDone', { title: request.title }), {
    description: isApiDown(error) ? undefined : apiErrorMessage(t, error),
    duration: Infinity,
    cancel: { label: t('dialog.close'), onClick: () => toast.dismiss() },
    action: {
      label: t('confirm.tryAgain'),
      onClick: () => void request.onConfirm().catch((retryError: unknown) => sayNotDone(request, retryError)),
    },
  });
}

export const useConfirmStore = create<ConfirmState>()((set, get) => {
  const isStillShown = ({ id }: AskedConfirm) => get().isOpen && get().asked?.id === id;

  return {
    asked: null,
    isOpen: false,
    isRunning: false,
    failure: null,
    ask: (request) => {
      const { asked, isOpen } = get();
      set({
        asked: { id: (asked?.id ?? 0) + 1, request, opener: isOpen && asked ? asked.opener : focusedElement() },
        isOpen: true,
        isRunning: false,
        failure: null,
      });
    },
    confirm: () => {
      const { asked, isRunning } = get();
      if (!asked || isRunning) {
        return;
      }
      set({ isRunning: true, failure: null });
      void asked.request
        .onConfirm()
        .then(() => {
          if (isStillShown(asked)) {
            set({ isOpen: false });
          }
        })
        .catch((error: unknown) => {
          if (isStillShown(asked)) {
            set({ isRunning: false, failure: { error } });
            return;
          }
          sayNotDone(asked.request, error);
        });
    },
    close: () => set({ isOpen: false }),
  };
});
