import { CheckIcon, ChevronRightIcon } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Card } from '@/components/card/card';
import { CardAction } from '@/components/card-action/card-action';
import { CardContent } from '@/components/card-content/card-content';
import { CardHeader } from '@/components/card-header/card-header';
import { CardTitle } from '@/components/card-title/card-title';
import { FirstStepDialog } from './first-step-dialog/first-step-dialog';
import { OpenFirstStep } from './open-first-step/open-first-step';
import { useFirstSteps } from './use-first-steps';

type FirstStepsProps = { venueId: string; children: ReactNode };

export function FirstSteps({ venueId, children }: FirstStepsProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const { steps, dialog, settingsRef } = useFirstSteps(venueId);
  const next = steps?.find(({ isDone }) => !isDone);

  return (
    <div
      ref={settingsRef}
      role="group"
      aria-label={t('venue.nav.settings')}
      tabIndex={-1}
      className="flex flex-col gap-4 outline-none lg:gap-6"
    >
      {steps && (
        <section aria-labelledby={titleId} className="max-lg:-mx-3 sm:max-lg:-mx-7">
          <Card>
            <CardHeader>
              <CardTitle>
                <h2 id={titleId}>{t('firstSteps.title')}</h2>
              </CardTitle>
              <CardAction look="muted">
                {t('firstSteps.count', { done: steps.filter(({ isDone }) => isDone).length, total: steps.length })}
              </CardAction>
            </CardHeader>
            <CardContent layout="close-stack">
              <ul className="flex flex-col">
                {steps.map(({ key, isDone }) => (
                  <li key={key}>
                    <OpenFirstStep
                      venueId={venueId}
                      step={key}
                      look="row"
                      onOpenDialog={dialog.open}
                      ref={dialog.registerRow(key)}
                    >
                      <span
                        aria-hidden="true"
                        className={
                          isDone
                            ? 'flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground'
                            : 'size-7 shrink-0 rounded-full border-2 border-dashed border-muted-foreground'
                        }
                      >
                        {isDone && <CheckIcon />}
                      </span>
                      <span className={isDone ? 'flex-1 text-muted-foreground' : 'flex-1 font-medium'}>
                        {t(`firstSteps.steps.${key}`)}
                        <span className="sr-only">{t(isDone ? 'firstSteps.done' : 'firstSteps.toDo')}</span>
                      </span>
                      <ChevronRightIcon aria-hidden="true" className="text-muted-foreground" />
                    </OpenFirstStep>
                  </li>
                ))}
              </ul>
              {next && (
                <OpenFirstStep venueId={venueId} step={next.key} look="next" onOpenDialog={dialog.open}>
                  {t(`firstSteps.next.${next.key}`)}
                </OpenFirstStep>
              )}
            </CardContent>
          </Card>
        </section>
      )}
      {children}
      <FirstStepDialog
        venueId={venueId}
        step={dialog.step}
        isOpen={dialog.isOpen}
        onOpenChange={dialog.changeOpen}
        onCloseAutoFocus={dialog.returnFocus}
      />
    </div>
  );
}
