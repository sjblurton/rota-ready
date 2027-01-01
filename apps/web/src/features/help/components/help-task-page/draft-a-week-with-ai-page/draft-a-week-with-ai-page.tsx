import { useTranslation } from 'react-i18next';
import { HelpTaskSteps } from '../help-task-steps/help-task-steps';

export function DraftAWeekWithAiPage() {
  const { t } = useTranslation();

  return (
    <HelpTaskSteps
      task="draft-a-week-with-ai"
      steps={[
        t('help.draftAWeekWithAi.steps.open'),
        t('help.draftAWeekWithAi.steps.start'),
        t('help.draftAWeekWithAi.steps.draft'),
        t('help.draftAWeekWithAi.steps.review'),
        t('help.draftAWeekWithAi.steps.edit'),
        t('help.draftAWeekWithAi.steps.publish'),
      ]}
      tips={[
        t('help.draftAWeekWithAi.tips.shiftNeeds'),
        t('help.draftAWeekWithAi.tips.short'),
        t('help.draftAWeekWithAi.tips.departments'),
        t('help.draftAWeekWithAi.tips.staff'),
        t('help.draftAWeekWithAi.tips.instructions'),
        t('help.draftAWeekWithAi.tips.stop'),
        t('help.draftAWeekWithAi.tips.clear'),
      ]}
      phone={{
        steps: [
          t('help.draftAWeekWithAi.steps.open'),
          t('help.draftAWeekWithAi.phone.steps.start'),
          t('help.draftAWeekWithAi.phone.steps.draft'),
          t('help.draftAWeekWithAi.phone.steps.review'),
          t('help.draftAWeekWithAi.phone.steps.edit'),
          t('help.draftAWeekWithAi.phone.steps.publish'),
        ],
        tips: [
          t('help.draftAWeekWithAi.tips.shiftNeeds'),
          t('help.draftAWeekWithAi.tips.short'),
          t('help.draftAWeekWithAi.tips.departments'),
          t('help.draftAWeekWithAi.tips.staff'),
          t('help.draftAWeekWithAi.tips.instructions'),
          t('help.draftAWeekWithAi.phone.tips.stop'),
          t('help.draftAWeekWithAi.phone.tips.clear'),
        ],
      }}
    />
  );
}
