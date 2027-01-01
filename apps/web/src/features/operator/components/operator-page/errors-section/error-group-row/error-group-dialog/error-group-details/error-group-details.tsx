import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { errorGroupQuery } from '@/features/operator/queries/error-queries/error-queries';
import { useSetErrorMuted } from './error-mutations/error-mutations';
import { seenAt } from '@/features/operator/components/operator-page/seen-at/seen-at';
import { apiErrorMessage } from '@/i18n/api-error-message';
import { Alert, AlertDescription } from '@/shadcn/components/ui/alert';
import { Button } from '@/shadcn/components/ui/button';
import { errorSource } from '@rota-ready/shared';

export function ErrorGroupDetails({ groupId }: { groupId: string }) {
  const { t } = useTranslation();
  const { data: detail, error } = useQuery(errorGroupQuery(groupId));
  const changeMute = useSetErrorMuted(groupId);

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertDescription>{apiErrorMessage(t, error)}</AlertDescription>
      </Alert>
    );
  }
  if (!detail) {
    return <p className="text-sm text-muted-foreground">{t('operator.errors.dialog.loading')}</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-2">
        <p className="text-sm text-muted-foreground">
          {detail.mutedAt
            ? t('operator.errors.dialog.mutedAt', { at: seenAt(detail.mutedAt) })
            : t('operator.errors.dialog.notMuted')}
        </p>
        <Button
          variant="outline"
          size="sm"
          className="self-start"
          disabled={changeMute.isPending}
          onClick={() => changeMute.mutate(detail.mutedAt === null)}
        >
          {detail.mutedAt ? t('operator.errors.dialog.unmute') : t('operator.errors.dialog.mute')}
        </Button>
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-medium">{t('operator.errors.dialog.stack')}</h3>
        <pre className="max-h-64 overflow-auto rounded-md bg-muted p-3 font-mono text-xs">
          {detail.stack || t('operator.errors.dialog.noStack')}
        </pre>
        {detail.source === errorSource.browser && detail.stack !== '' && !detail.stackMapped && (
          <p className="text-xs text-muted-foreground">{t('operator.errors.dialog.minifiedStack')}</p>
        )}
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-medium">{t('operator.errors.dialog.occurrences')}</h3>
        <ul className="flex flex-col gap-2 text-sm">
          {detail.occurrences.map((occurrence) => (
            <li key={occurrence.id} className="flex flex-col rounded-md border p-2">
              <span className="font-medium">
                {seenAt(occurrence.occurredAt)}, {t(`operator.errors.kinds.${occurrence.kind}`)}
              </span>
              <span className="text-muted-foreground">
                {t('operator.errors.dialog.version', { version: occurrence.appVersion })}, {occurrence.browser}
              </span>
              <span className="text-xs text-muted-foreground">
                {t('operator.errors.dialog.venue', { id: occurrence.venueId ?? t('operator.errors.dialog.none') })},{' '}
                {t('operator.errors.dialog.user', { id: occurrence.userId ?? t('operator.errors.dialog.none') })}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
