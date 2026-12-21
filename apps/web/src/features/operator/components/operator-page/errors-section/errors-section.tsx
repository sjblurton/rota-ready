import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { errorGroupsQuery } from '@/features/operator/queries/error-queries/error-queries';
import { ErrorGroupTable } from './error-group-table/error-group-table';

export function ErrorsSection({ venueId }: { venueId: string | null }) {
  const { t } = useTranslation();
  const { data: groups } = useSuspenseQuery(errorGroupsQuery(venueId));
  const unmuted = groups.filter((group) => group.mutedAt === null);
  const muted = groups.filter((group) => group.mutedAt !== null);

  return (
    <div className="flex flex-col gap-6">
      {unmuted.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('operator.errors.empty')}</p>
      ) : (
        <ErrorGroupTable groups={unmuted} />
      )}
      {muted.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="text-lg font-medium">{t('operator.errors.muted.title')}</h3>
          <ErrorGroupTable groups={muted} />
        </section>
      )}
    </div>
  );
}
