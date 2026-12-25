import { useTranslation } from 'react-i18next';
import { useWarningLines } from '@/features/rota/components/rota-page/use-warning-lines/use-warning-lines';
import { type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { PublishWarningsPerson } from './publish-warnings-person/publish-warnings-person';
import { warningsByPerson } from './warnings-by-person';

export function PublishWarnings({ rotaRef }: { rotaRef: RotaRef }) {
  const { t } = useTranslation();
  const { all } = useWarningLines(rotaRef);
  if (all.length === 0) {
    return null;
  }
  return (
    <section className="flex shrink-0 flex-col">
      <h3 className="mt-2 text-base font-semibold">{t('rota.warnings.count', { count: all.length })}</h3>
      <p className="text-sm text-muted-foreground">{t('rota.publish.canStillPublish')}</p>
      <ul aria-label={t('rota.publish.warningsListLabel')} className="mt-4 lg:max-h-60 lg:overflow-y-auto">
        {warningsByPerson(all).map((person) => (
          <PublishWarningsPerson key={person.staffMemberId} name={person.staffMemberName} lines={person.lines} />
        ))}
      </ul>
    </section>
  );
}
