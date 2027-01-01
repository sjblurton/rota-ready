import { toast } from 'sonner';
import { create } from 'zustand';
import { i18n } from '@/i18n/i18n';
import { apiErrorMessage } from '@/i18n/api-error-message';
import { isApiDown } from '@/lib/api/api';

interface ConfirmContent {
  actionKey: string;
  title: string;
  subtitle?: string;
  consequence: string;
  lines?: string[];
  confirmLabel: string;
  focusIfOpenerGone?: () => HTMLElement | null;
}

interface ActionRequest extends ConfirmContent {
  kind: 'confirm' | 'destructive';
  onConfirm: () => Promise<unknown>;
}

interface NoticeRequest extends ConfirmContent {
  kind: 'notice';
  onOk: () => void;
}

export type ConfirmRequest = ActionRequest | NoticeRequest;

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
  run: (request: ActionRequest) => void;
  close: () => void;
}

function focusedElement() {
  const { activeElement, body } = document;
  return activeElement !== body && activeElement instanceof HTMLElement ? activeElement : null;
}

function sayNotDone(request: ActionRequest, error: unknown) {
  const t = i18n.getFixedT(null, 'translation');
  const id = toast.error(t('confirm.notDone', { title: request.title }), {
    description: [request.subtitle, isApiDown(error) ? undefined : apiErrorMessage(t, error)]
      .filter(Boolean)
      .join(' · '),
    duration: Infinity,
    cancel: { label: t('dialog.close'), onClick: () => toast.dismiss(id) },
    action: { label: t('confirm.tryAgain'), onClick: () => useConfirmStore.getState().run(request) },
  });
}

export const useConfirmStore = create<ConfirmState>()((set, get) => {
  const running = new Set<string>();
  const isShown = ({ actionKey }: ConfirmRequest) => get().isOpen && get().asked?.request.actionKey === actionKey;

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
        isRunning: running.has(request.actionKey),
        failure: null,
      });
    },
    confirm: () => {
      const { asked, run } = get();
      if (!asked) {
        return;
      }
      const { request } = asked;
      if (request.kind !== 'notice') {
        run(request);
        return;
      }
      request.onOk();
      if (isShown(request)) {
        set({ isOpen: false });
      }
    },
    run: (request) => {
      if (running.has(request.actionKey)) {
        return;
      }
      running.add(request.actionKey);
      if (isShown(request)) {
        set({ isRunning: true, failure: null });
      }
      void request
        .onConfirm()
        .then(() => {
          running.delete(request.actionKey);
          if (isShown(request)) {
            set({ isOpen: false });
          }
        })
        .catch((error: unknown) => {
          running.delete(request.actionKey);
          if (isShown(request)) {
            set({ isRunning: false, failure: { error } });
            return;
          }
          sayNotDone(request, error);
        });
    },
    close: () => set({ isOpen: false }),
  };
});
