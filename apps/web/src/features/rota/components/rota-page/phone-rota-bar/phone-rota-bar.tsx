import { useTranslation } from 'react-i18next';
import { PhoneMoreMenu } from './phone-more-menu/phone-more-menu';
import { PublishRotaDialog } from '@/features/rota/components/rota-page/publish-rota-dialog/publish-rota-dialog';
import { SendUpdatesDialog } from '@/features/rota/components/rota-page/send-updates-dialog/send-updates-dialog';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

interface PhoneRotaBarProps {
  rotaRef: RotaRef;
  weekStarted: boolean;
}

export function PhoneRotaBar({ rotaRef, weekStarted }: PhoneRotaBarProps) {
  const { t } = useTranslation();

  return (
    <section
      aria-label={t('rota.phone.actionsBar')}
      data-slot="phone-rota-bar"
      className="fixed inset-x-0 bottom-0 z-40 box-border flex h-(--bottom-bar-height) items-start gap-2 border-t bg-background px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
    >
      <PhoneMoreMenu rotaRef={rotaRef} weekStarted={weekStarted} />
      <PublishRotaDialog rotaRef={rotaRef} isInBar />
      <SendUpdatesDialog rotaRef={rotaRef} isInBar />
    </section>
  );
}
