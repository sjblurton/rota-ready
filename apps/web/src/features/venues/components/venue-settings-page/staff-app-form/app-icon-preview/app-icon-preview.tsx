import { appIconSvg } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';

export function AppIconPreview({ letters }: { letters: string }) {
  const { t } = useTranslation();

  return (
    <img
      className="size-24 self-center rounded-2xl border"
      src={`data:image/svg+xml,${encodeURIComponent(appIconSvg(letters))}`}
      alt={t('venue.staffApp.icon', { letters })}
    />
  );
}
