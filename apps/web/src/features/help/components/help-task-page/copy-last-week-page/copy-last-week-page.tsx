import { useTranslation } from 'react-i18next';
import { HelpTaskSteps } from '../help-task-steps/help-task-steps';

export function CopyLastWeekPage() {
  const { t } = useTranslation();

  return (
    <HelpTaskSteps
      task="copy-last-week"
      steps={[
        t('help.copyLastWeek.steps.nextWeek'),
        t('help.copyLastWeek.steps.copy'),
        t('help.copyLastWeek.steps.check'),
      ]}
      tips={[
        t('help.copyLastWeek.tips.emptyWeek'),
        t('help.copyLastWeek.tips.overlap'),
        t('help.copyLastWeek.tips.emptyRows'),
        t('help.copyLastWeek.tips.departments'),
      ]}
    />
  );
}
