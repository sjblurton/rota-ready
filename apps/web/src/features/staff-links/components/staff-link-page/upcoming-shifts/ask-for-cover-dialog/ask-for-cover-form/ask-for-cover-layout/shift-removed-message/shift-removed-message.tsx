import { useTranslation } from 'react-i18next';

export function ShiftRemovedMessage() {
  const { t } = useTranslation();

  return (
    <p
      ref={(element) => element?.scrollIntoView({ block: 'nearest' })}
      role="alert"
      className="text-sm text-destructive"
    >
      {t('staffLink.page.coverShiftRemoved')}
    </p>
  );
}
