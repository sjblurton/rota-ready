import { DAILY_REST_HOURS, WEEKLY_REST_HOURS } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { HelpTaskSteps } from '../help-task-steps/help-task-steps';

const restValues = { dailyRestHours: DAILY_REST_HOURS, weeklyRestHours: WEEKLY_REST_HOURS };

export function BuildAWeekPage() {
  const { t } = useTranslation();

  return (
    <HelpTaskSteps
      task="build-a-week"
      steps={[
        t('help.buildAWeek.steps.day'),
        t('help.buildAWeek.steps.role'),
        t('help.buildAWeek.steps.times'),
        t('help.buildAWeek.steps.save'),
        t('help.buildAWeek.steps.result'),
        t('help.buildAWeek.steps.daySheet'),
      ]}
      tips={[
        t('help.buildAWeek.tips.otherDays'),
        t('help.buildAWeek.tips.overnight'),
        t('help.buildAWeek.tips.untilClose'),
        t('help.buildAWeek.tips.rest', restValues),
        t('help.buildAWeek.tips.hours'),
      ]}
      phone={{
        steps: [
          t('help.buildAWeek.phone.steps.day'),
          t('help.buildAWeek.steps.role'),
          t('help.buildAWeek.phone.steps.times'),
          t('help.buildAWeek.phone.steps.save'),
          t('help.buildAWeek.phone.steps.result'),
          t('help.buildAWeek.phone.steps.daySheet'),
        ],
        tips: [
          t('help.buildAWeek.phone.tips.otherDays'),
          t('help.buildAWeek.tips.overnight'),
          t('help.buildAWeek.phone.tips.untilClose'),
          t('help.buildAWeek.phone.tips.rest', restValues),
          t('help.buildAWeek.phone.tips.hours'),
        ],
      }}
    />
  );
}
