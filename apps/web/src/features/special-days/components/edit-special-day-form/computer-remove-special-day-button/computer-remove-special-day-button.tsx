import { useTranslation } from 'react-i18next';
import { DestructiveButton } from '@/components/destructive-button/destructive-button';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';

type ComputerRemoveSpecialDayButtonProps = {
  disabled: boolean;
  onRemove: () => void;
};

export function ComputerRemoveSpecialDayButton({ disabled, onRemove }: ComputerRemoveSpecialDayButtonProps) {
  const { t } = useTranslation();
  if (usePhoneLayout()) {
    return null;
  }

  return (
    <DestructiveButton type="button" className="mr-auto" disabled={disabled} onClick={onRemove}>
      {t('specialDays.form.remove')}
    </DestructiveButton>
  );
}
