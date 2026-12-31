import { useTranslation } from 'react-i18next';
import { HelpTaskSteps } from '../help-task-steps/help-task-steps';

export function SetUpYourVenuePage() {
  const { t } = useTranslation();

  return (
    <HelpTaskSteps
      task="set-up-your-venue"
      steps={[
        t('help.setUpYourVenue.steps.roles'),
        t('help.setUpYourVenue.steps.departments'),
        t('help.setUpYourVenue.steps.openingHours'),
        t('help.setUpYourVenue.steps.specialDays'),
        t('help.setUpYourVenue.steps.bankHolidays'),
      ]}
      tips={[]}
      phone={{
        steps: [
          t('help.setUpYourVenue.phone.steps.roles'),
          t('help.setUpYourVenue.phone.steps.departments'),
          t('help.setUpYourVenue.phone.steps.openingHours'),
          t('help.setUpYourVenue.phone.steps.specialDays'),
          t('help.setUpYourVenue.phone.steps.bankHolidays'),
        ],
        tips: [],
      }}
    />
  );
}
