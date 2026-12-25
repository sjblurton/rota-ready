import type { PublishResult, SendUpdatesResult } from '@rota-ready/shared';
import type { UseMutationResult } from '@tanstack/react-query';
import { useState } from 'react';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { notifiedOf } from './notified-of';

type NotifyMutationHook<Result> = (
  rotaRef: RotaRef,
  options: { closeDialog: () => void; showResult: () => void },
) => UseMutationResult<Result, Error, void>;

export function useNotifyDialog<Result extends PublishResult | SendUpdatesResult>(
  useNotifyMutation: NotifyMutationHook<Result>,
  rotaRef: RotaRef,
) {
  const [open, setOpen] = useState(false);
  const mutation = useNotifyMutation(rotaRef, {
    closeDialog: () => setOpen(false),
    showResult: () => setOpen(true),
  });
  const result = mutation.data;
  const notified = result && notifiedOf(result);

  function confirm() {
    mutation.mutate();
  }

  function changeOpen(isNextOpen: boolean) {
    setOpen(isNextOpen);
    if (isNextOpen && !mutation.isPending) {
      mutation.reset();
    }
  }

  return { open, changeOpen, confirm, isPending: mutation.isPending, result, notified };
}
