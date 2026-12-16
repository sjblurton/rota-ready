import { useTranslation } from 'react-i18next';
import { HelpTaskSteps } from '../help-task-steps/help-task-steps';

export function SetUpYourVenuePage() {
  const { t } = useTranslation();

  return (
    <HelpTaskSteps
      task="set-up-your-venue"
      steps={[
        t('help.setUpYourVenue.steps.signUp'),
        t('help.setUpYourVenue.steps.venue'),
        t('help.setUpYourVenue.steps.roles'),
        t('help.setUpYourVenue.steps.openingHours'),
      ]}
      tips={[
        t('help.setUpYourVenue.tips.confirmEmail'),
        t('help.setUpYourVenue.tips.timezone'),
        t('help.setUpYourVenue.tips.specialDays'),
        t('help.setUpYourVenue.tips.bankHolidays'),
        t('help.setUpYourVenue.tips.departments'),
      ]}
    />
  );
}
