import { useTranslation } from 'react-i18next';
import { BoldedText } from './bolded-text';
import { useHelpTaskSteps, type UseHelpTaskStepsArguments } from './use-help-task-steps';
import { Card } from '@/components/card/card';
import { CardContent } from '@/components/card-content/card-content';
import { CardHeader } from '@/components/card-header/card-header';
import { CardTitle } from '@/components/card-title/card-title';

type HelpTaskStepsProps = UseHelpTaskStepsArguments;

export function HelpTaskSteps(props: HelpTaskStepsProps) {
  const { t } = useTranslation();
  const { overview, steps, tips, pictureClassName } = useHelpTaskSteps(props);

  return (
    <>
      {overview && <img src={overview.url} alt={overview.alt} className={pictureClassName} />}
      <ol className="flex list-decimal flex-col gap-10 pl-6 marker:font-semibold marker:text-foreground">
        {steps.map(({ text, screenshotUrl, screenshotAlt }) => (
          <li key={text} className="pl-2 text-lg text-muted-foreground">
            <div className="flex flex-col gap-3">
              <p>
                <BoldedText text={text} />
              </p>
              {screenshotUrl && (
                <img src={screenshotUrl} alt={screenshotAlt} className={pictureClassName} loading="lazy" />
              )}
            </div>
          </li>
        ))}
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
