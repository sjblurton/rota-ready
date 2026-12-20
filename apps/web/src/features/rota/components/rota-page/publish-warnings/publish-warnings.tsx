import { useTranslation } from 'react-i18next';
import { type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useWarningLines } from '@/features/rota/components/rota-page/use-warning-lines/use-warning-lines';

export function PublishWarnings({ rotaRef }: { rotaRef: RotaRef }) {
  const { t } = useTranslation();
  const { all } = useWarningLines(rotaRef);
  if (all.length === 0) {
    return null;
  }
  return (
    <section className="flex flex-col gap-1 text-sm">
      <h3 className="font-medium">{t('rota.publish.warnings', { count: all.length })}</h3>
      <ul aria-label={t('rota.publish.warningsListLabel')} className="max-h-40 list-disc overflow-y-auto pl-5">
        {all.map((line) => (
          <li key={line.key}>{line.text}</li>
        ))}
      </ul>
    </section>
  );
}
