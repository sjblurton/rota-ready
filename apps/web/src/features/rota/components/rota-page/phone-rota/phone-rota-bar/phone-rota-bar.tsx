import { useTranslation } from 'react-i18next';
import { InertWhileLeaving } from '@/features/rota/components/inert-while-leaving/inert-while-leaving';
import { useHoldSwipingOff } from '@/features/rota/hooks/swiping-off/swiping-off';
import { draftStatus } from '@/features/rota/components/rota-page/use-draft-with-ai/use-draft-with-ai';
import { useRotaDraft } from '@/features/rota/components/rota-page/use-rota-draft/use-rota-draft';
import { PhoneMore } from './phone-more/phone-more';
import { PublishRotaDialog } from '@/features/rota/components/rota-page/publish-rota-dialog/publish-rota-dialog';
import { SendUpdatesDialog } from '@/features/rota/components/rota-page/send-updates-dialog/send-updates-dialog';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

interface PhoneRotaBarProps {
  rotaRef: RotaRef;
  weekStarted: boolean;
  today: string;
}

export function PhoneRotaBar({ rotaRef, weekStarted, today }: PhoneRotaBarProps) {
  const { t } = useTranslation();
  const { controls } = useRotaDraft();
  const isDrafting = controls.state.status === draftStatus.drafting;
  const holdSwipingOff = useHoldSwipingOff();

  return (
    <section
      aria-label={t('rota.phone.actionsBar')}
      data-slot="phone-rota-bar"
      ref={isDrafting ? holdSwipingOff : null}
      className="@container fixed inset-x-0 bottom-0 z-40 box-border flex h-(--bottom-bar-height) items-start gap-2.5 not-has-[button]:hidden @max-[12.5rem]:[&_button]:whitespace-normal border-t bg-background px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
    >
      <InertWhileLeaving>
        <PhoneMore rotaRef={rotaRef} weekStarted={weekStarted} today={today} />
        <PublishRotaDialog rotaRef={rotaRef} today={today} />
        <SendUpdatesDialog rotaRef={rotaRef} today={today} />
      </InertWhileLeaving>
    </section>
  );
}
