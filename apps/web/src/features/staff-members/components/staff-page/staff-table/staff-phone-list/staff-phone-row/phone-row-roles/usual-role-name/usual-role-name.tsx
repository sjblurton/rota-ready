import { useTranslation } from 'react-i18next';

export function UsualRoleName({ name }: { name: string }) {
  const { t } = useTranslation();

  return (
    <span className="font-semibold">
      {name}
      <span className="sr-only"> {t('staff.roles.usualSuffix')}</span>
    </span>
  );
}
