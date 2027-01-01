import { useTranslation } from 'react-i18next';
import { FoldedWarnings } from '@/features/rota/components/rota-page/folded-warnings/folded-warnings';

export interface ShiftWarning {
  title: string;
  text: string;
}

export function ShiftWarningsLine({ warnings }: { warnings: ShiftWarning[] }) {
  const { t } = useTranslation();
  const count = warnings.length;
  const [first] = warnings;
  const isOnly = count === 1;
  return (
    <>
      <p role="status" className="sr-only">
        {warnings.map(({ text }) => text).join(' ')}
      </p>
      {first && (
        <div data-shift-warnings>
          <FoldedWarnings
            opens="above"
            label={isOnly ? first.title : t('rota.warnings.count', { count })}
            only={
              isOnly ? { words: first.text, line: <span className="min-w-0 truncate">{first.text}</span> } : undefined
            }
          >
            <ul className="flex flex-col gap-2">
              {warnings.map(({ text }) => (
                <li key={text} className="pl-6">
                  {text}
                </li>
              ))}
            </ul>
          </FoldedWarnings>
        </div>
      )}
    </>
  );
}
