import { useTranslation } from 'react-i18next';
import { type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { FoldedWarnings } from '@/features/rota/components/rota-page/folded-warnings/folded-warnings';
import { useWarningLines } from '@/features/rota/components/rota-page/use-warning-lines/use-warning-lines';
import { WarningLines } from '../warning-lines/warning-lines';
import { WarningList } from '../warning-list/warning-list';

export function ComputerWarningsSummary({ rotaRef }: { rotaRef: RotaRef }) {
  const { t } = useTranslation();
  const warnings = useWarningLines(rotaRef);
  const count = warnings.all.length;
  const [first] = warnings.all;
  const isOnly = count === 1;
  const listLabel = warnings.rest.length > 0 ? t('rota.restWarning.listLabel') : t('rota.warnings.otherListLabel');
  return (
    <>
      <p role="status" className="sr-only">
        {first && t('rota.warnings.summary', { count })}
      </p>
      {first && (
        <FoldedWarnings
          label={isOnly ? first.title : t('rota.warnings.count', { count })}
          only={
            isOnly
              ? { words: first.text, line: <WarningList label={listLabel} lines={warnings.all} look="line" /> }
              : undefined
          }
        >
          <div className="flex flex-col gap-2">
            <WarningLines warnings={warnings} />
            <p className="pl-6">{t('rota.warnings.canStillPublish')}</p>
          </div>
        </FoldedWarnings>
      )}
    </>
  );
}
