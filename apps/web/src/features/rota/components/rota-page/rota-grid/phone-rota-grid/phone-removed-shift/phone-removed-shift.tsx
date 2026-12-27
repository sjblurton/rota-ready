import { useTranslation } from 'react-i18next';

export function PhoneRemovedShift({ times }: { times: string }) {
  const { t } = useTranslation();
  const [start, end] = times.split('–', 2);
  return (
    <div
      role="img"
      aria-label={t('rota.phone.removedShift', { times })}
      className="@container flex min-h-13 w-full flex-1 flex-col items-center justify-center rounded-md border border-dashed border-muted-foreground text-xs text-muted-foreground line-through"
    >
      <span className="flex flex-col items-center text-shift-box">
        <span>{start}</span>
        <span>{end}</span>
      </span>
    </div>
  );
}
