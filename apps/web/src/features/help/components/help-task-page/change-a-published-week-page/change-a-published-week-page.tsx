import { useTranslation } from 'react-i18next';
import { HelpTaskSteps } from '../help-task-steps/help-task-steps';

export function ChangeAPublishedWeekPage() {
  const { t } = useTranslation();

  return (
    <HelpTaskSteps
      task="change-a-published-week"
      steps={[
        t('help.changeAPublishedWeek.steps.open'),
        t('help.changeAPublishedWeek.steps.edit'),
        t('help.changeAPublishedWeek.steps.changed'),
        t('help.changeAPublishedWeek.steps.sendUpdates'),
        t('help.changeAPublishedWeek.steps.confirm'),
        t('help.changeAPublishedWeek.steps.tell'),
      ]}
      tips={[
        t('help.changeAPublishedWeek.tips.added'),
        t('help.changeAPublishedWeek.tips.removed'),
        t('help.changeAPublishedWeek.tips.notes'),
        t('help.changeAPublishedWeek.tips.live'),
        t('help.changeAPublishedWeek.tips.discard'),
        t('help.changeAPublishedWeek.tips.departments'),
      ]}
    />
  );
}
