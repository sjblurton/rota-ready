import { useIsMutating, useSuspenseQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import {
  sendKey,
  watchSend,
  type SendAction,
  type SendResult,
  type SentRota,
} from '@/features/rota/utils/sent-rota/sent-rota';

interface NotifyDialogOptions {
  action: SendAction;
  rotaRef: RotaRef;
  today: string;
}

interface NotifyMutation {
  mutate: (sent: SentRota) => void;
}

type NotifyMutationHook = (rotaRef: RotaRef, options: { closeDialog: () => void }) => NotifyMutation;

function useSentRota({ action, rotaRef, today }: NotifyDialogOptions): SentRota {
  const { timeZone } = useRotaWeek(rotaRef);
  const { data: departments } = useSuspenseQuery(departmentsQuery(rotaRef.venueId));
  const departmentName = departments.find(({ id }) => id === rotaRef.departmentId)?.name ?? '';
  return { action, rotaRef, today, timeZone, departmentName };
}

function useResultDialog(id: string) {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<SendResult>();

  useEffect(
    () =>
      watchSend({
        id,
        show: (sentResult) => {
          setResult(sentResult);
          setOpen(true);
        },
      }),
    [id],
  );

  function changeOpen(isNextOpen: boolean) {
    setOpen(isNextOpen);
    if (isNextOpen) {
      setResult(undefined);
    }
  }

  return { open, changeOpen, result };
}

export function useNotifyDialog(options: NotifyDialogOptions, useNotifyMutation: NotifyMutationHook) {
  const sent = useSentRota(options);
  const mutationKey = sendKey(options.action, options.rotaRef);
  const dialog = useResultDialog(mutationKey.join('/'));
  const isPending = useIsMutating({ mutationKey }) > 0;
  const mutation = useNotifyMutation(options.rotaRef, { closeDialog: () => dialog.changeOpen(false) });

  function confirm() {
    mutation.mutate(sent);
  }

  return { ...dialog, confirm, isPending, sent };
}
