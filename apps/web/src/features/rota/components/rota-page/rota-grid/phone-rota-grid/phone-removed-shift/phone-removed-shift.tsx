import { useTranslation } from 'react-i18next';

export function PhoneRemovedShift({ times }: { times: string }) {
  const { t } = useTranslation();
  const [start, end] = times.split('–', 2);
  return (
    <div
      role="img"
      aria-label={t('rota.phone.removedShift', { times })}
      className="flex min-h-11 w-full flex-col items-center justify-center rounded-md border border-dashed border-muted-foreground text-xs text-muted-foreground line-through"
    >
      <span>{start}</span>
      <span>{end}</span>
    </div>
  );
}
