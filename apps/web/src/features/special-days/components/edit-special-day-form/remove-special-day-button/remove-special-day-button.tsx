import type { SpecialDay } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { askToConfirm } from '@/components/confirm-dialog/confirm-dialog';
import { useRemoveSpecialDay } from '@/features/special-days/queries/special-day-mutations/special-day-mutations';
import { Button } from '@/shadcn/components/ui/button';

type RemoveSpecialDayButtonProps = {
  venueId: string;
  specialDay: SpecialDay;
  onDone: () => void;
};

export function RemoveSpecialDayButton({ venueId, specialDay, onDone }: RemoveSpecialDayButtonProps) {
  const { t } = useTranslation();
  const remove = useRemoveSpecialDay(
    { venueId, specialDayId: specialDay.id },
    { onSuccess: onDone, showsErrorToast: false },
  );

  function ask() {
    askToConfirm({
      actionKey: `remove-special-day:${specialDay.id}`,
      title: t('specialDays.onPhone.removeTitle'),
      consequence: specialDay.repeatsEveryYear
        ? t('specialDays.onPhone.removeEveryYear')
        : t('specialDays.onPhone.removeOneDay'),
      confirmLabel: t('specialDays.onPhone.removeConfirm'),
      kind: 'destructive',
      onConfirm: () => remove.mutateAsync(),
    });
  }

  return (
    <Button
      type="button"
      variant="outline"
      className="h-11 w-full shrink-0 text-base font-semibold text-destructive"
      onClick={ask}
    >
      {t('specialDays.form.remove')}
    </Button>
  );
}
