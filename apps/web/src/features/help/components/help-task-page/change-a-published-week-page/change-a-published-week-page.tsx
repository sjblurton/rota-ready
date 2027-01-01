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
        t('help.changeAPublishedWeek.tips.live'),
        t('help.changeAPublishedWeek.tips.discard'),
        t('help.changeAPublishedWeek.tips.departments'),
      ]}
      phone={{
        steps: [
          t('help.changeAPublishedWeek.phone.steps.open'),
          t('help.changeAPublishedWeek.phone.steps.edit'),
          t('help.changeAPublishedWeek.phone.steps.changed'),
          t('help.changeAPublishedWeek.phone.steps.sendUpdates'),
          t('help.changeAPublishedWeek.phone.steps.confirm'),
          t('help.changeAPublishedWeek.phone.steps.tell'),
        ],
        tips: [
          t('help.changeAPublishedWeek.phone.tips.live'),
          t('help.changeAPublishedWeek.phone.tips.discard'),
          t('help.changeAPublishedWeek.phone.tips.departments'),
        ],
      }}
    />
  );
}
