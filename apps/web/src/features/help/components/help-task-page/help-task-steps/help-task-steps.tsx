import { useTranslation } from 'react-i18next';
import { BOLD_MARK, BoldedText } from './bolded-text';
import { helpOverviewUrl, helpScreenshotUrl } from './help-screenshot';
import type { HelpTaskSlug } from '@/features/help/utils/help-tasks/help-tasks';
import { cn } from '@/shadcn/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/shadcn/components/ui/card';

const pictureWidths = { computer: 'w-full', phone: 'mx-auto w-full max-w-sm' } as const;

type HelpTaskStepsProps = {
  task: HelpTaskSlug;
  steps: string[];
  tips: string[];
  takenOn?: keyof typeof pictureWidths;
};

export function HelpTaskSteps({ task, steps, tips, takenOn = 'computer' }: HelpTaskStepsProps) {
  const { t } = useTranslation();
  const overview = helpOverviewUrl(task);
  const pictureClassName = cn('rounded-lg border', pictureWidths[takenOn]);
  const plainSteps = steps.map((step) => step.replaceAll(BOLD_MARK, ''));

  return (
    <>
      {overview && (
        <img
          src={overview}
          alt={t('help.overviewAlt', { steps: plainSteps.map((step, index) => `${index + 1}. ${step}`).join(' ') })}
          className={pictureClassName}
        />
      )}
      <ol className="flex list-decimal flex-col gap-10 pl-6 marker:font-semibold marker:text-foreground">
        {steps.map((step, index) => {
          const screenshot = helpScreenshotUrl(task, index + 1);
          return (
            <li key={step} className="pl-2 text-lg text-muted-foreground">
              <div className="flex flex-col gap-3">
                <p>
                  <BoldedText text={step} />
                </p>
                {screenshot && (
                  <img src={screenshot} alt={plainSteps[index]} className={pictureClassName} loading="lazy" />
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {tips.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>{t('help.tips')}</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex list-disc flex-col gap-2 pl-5 text-muted-foreground marker:text-muted-foreground">
              {tips.map((tip) => (
                <li key={tip}>
                  <BoldedText text={tip} />
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </>
  );
}
