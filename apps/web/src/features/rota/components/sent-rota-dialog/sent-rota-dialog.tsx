import { Dialog } from '@/components/dialog/dialog';
import { NotifyResult } from '@/features/rota/components/notify-result/notify-result';
import { useOpenedResult } from '@/features/rota/utils/sent-rota/sent-rota';

export function SentRotaDialog() {
  const { opened, isOpen, close } = useOpenedResult();

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(isNextOpen) => {
        if (!isNextOpen) {
          close();
        }
      }}
    >
      {opened && <NotifyResult sent={opened.sent} result={opened.result} namesDepartment />}
    </Dialog>
  );
}
