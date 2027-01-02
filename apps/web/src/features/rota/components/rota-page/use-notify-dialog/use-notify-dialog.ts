import type { PublishResult, SendUpdatesResult } from '@rota-ready/shared';
import type { UseMutationResult } from '@tanstack/react-query';
import { useState } from 'react';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useOneAtATime } from '@/lib/use-one-at-a-time/use-one-at-a-time';
import { notifiedOf } from './notified-of';

type NotifyMutationHook<Result, Variables> = (
  rotaRef: RotaRef,
  options: { closeDialog: () => void },
) => UseMutationResult<Result, Error, Variables>;

export function useNotifyDialog<Result extends PublishResult | SendUpdatesResult, Variables>(
  useNotifyMutation: NotifyMutationHook<Result, Variables>,
  rotaRef: RotaRef,
  variables: Variables,
) {
  const [open, setOpen] = useState(false);
  const mutation = useNotifyMutation(rotaRef, { closeDialog: () => setOpen(false) });
  const sendOnce = useOneAtATime((sent: Variables) => mutation.mutateAsync(sent));
  const result = mutation.data;
  const notified = result && notifiedOf(result);

  function confirm() {
    sendOnce(variables);
  }

  function changeOpen(isNextOpen: boolean) {
    if (mutation.isPending) {
      return;
    }
    setOpen(isNextOpen);
    if (isNextOpen) {
      mutation.reset();
    }
  }

  return { open, changeOpen, confirm, isPending: mutation.isPending, result, notified };
}
