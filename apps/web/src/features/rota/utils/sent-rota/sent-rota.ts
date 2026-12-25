import { formatWeekRange, notifiedBy, type PublishResult, type SendUpdatesResult } from '@rota-ready/shared';
import { toast } from 'sonner';
import { create } from 'zustand';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { apiErrorMessage } from '@/i18n/api-error-message';
import { i18n } from '@/i18n/i18n';
import { isApiDown } from '@/lib/api/api';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';

export type SendAction = 'publish' | 'sendUpdates';

export type SendResult = PublishResult | SendUpdatesResult;

export interface SentRota {
  action: SendAction;
  rotaRef: RotaRef;
  departmentName: string;
  today: string;
  timeZone: string;
}

interface OpenedResult {
  sent: SentRota;
  result: SendResult;
}

interface OpenedResultState {
  opened: OpenedResult | null;
  isOpen: boolean;
  open: (opened: OpenedResult) => void;
  close: () => void;
}

export const useOpenedResult = create<OpenedResultState>()((set) => ({
  opened: null,
  isOpen: false,
  open: (opened) => set({ opened, isOpen: true }),
  close: () => set({ isOpen: false }),
}));

const onScreen = new Map<string, (result: SendResult) => void>();

export function sendKey(action: SendAction, { venueId, departmentId, weekStart }: RotaRef) {
  return ['send', action, venueId, departmentId, weekStart];
}

interface WatchedSend {
  id: string;
  show: (result: SendResult) => void;
}

export function watchSend({ id, show }: WatchedSend) {
  onScreen.set(id, show);
  return () => {
    if (onScreen.get(id) === show) {
      onScreen.delete(id);
    }
  };
}

function idOf({ action, rotaRef }: SentRota) {
  return sendKey(action, rotaRef).join('/');
}

function rotaName({ departmentName, rotaRef, today }: SentRota) {
  const t = i18n.getFixedT(null, 'translation');
  const dates = t('rota.phone.weekRange', formatWeekRange(rotaRef.weekStart, { today }));
  return t('rota.notify.rota', { department: departmentName, dates });
}

function sentTitle({ action }: SentRota, result: SendResult) {
  const t = i18n.getFixedT(null, 'translation');
  if (action === 'publish') {
    return t('rota.notify.published');
  }
  if (result.notifiedBy === notifiedBy.owner) {
    return t('rota.notify.updatesToSend');
  }
  return t('rota.notify.updatesSent');
}

function stayUntilClosed(id: string) {
  const t = i18n.getFixedT(null, 'translation');
  return { id, duration: Infinity, cancel: { label: t('dialog.close'), onClick: () => toast.dismiss(id) } };
}

export function announceSent(sent: SentRota, result: SendResult) {
  const id = idOf(sent);
  const show = onScreen.get(id);
  if (show) {
    toast.dismiss(id);
    show(result);
    return;
  }
  const t = i18n.getFixedT(null, 'translation');
  toast.success(sentTitle(sent, result), {
    ...stayUntilClosed(id),
    description: rotaName(sent),
    action: { label: t('rota.notify.seeResult'), onClick: () => useOpenedResult.getState().open({ sent, result }) },
  });
}

export function announceNotSent(sent: SentRota, error: unknown) {
  const t = i18n.getFixedT(null, 'translation');
  const id = idOf(sent);
  if (onScreen.has(id)) {
    toastApiError(t, error);
    return;
  }
  if (isApiDown(error)) {
    toast.error(t(`rota.notify.maybeNotSent.${sent.action}`), { ...stayUntilClosed(id), description: rotaName(sent) });
    return;
  }
  toast.error(t(`rota.notify.notSent.${sent.action}`), {
    ...stayUntilClosed(id),
    description: `${rotaName(sent)} · ${apiErrorMessage(t, error)}`,
  });
}
