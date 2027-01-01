import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { Button } from '@/shadcn/components/ui/button';
import { scrollIntoViewWhenShown } from '@/features/rota/components/rota-page/rota-grid/scroll-into-view-when-shown/scroll-into-view-when-shown';

type UnconfirmedShiftDaysProps = { days: string; onSendAgain: () => void };

export function UnconfirmedShiftDays({ days, onSendAgain }: UnconfirmedShiftDaysProps) {
  const { t } = useTranslation();

  return (
    <div ref={scrollIntoViewWhenShown} className="flex flex-col items-start gap-2">
      <FieldError>{t('rota.addDays.unconfirmed', { days })}</FieldError>
      <Button type="button" variant="outline" onClick={onSendAgain}>
        {t('rota.addDays.sendAgain')}
      </Button>
    </div>
  );
}
