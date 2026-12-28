import { useTranslation } from 'react-i18next';
import { HelpTaskSteps } from '../help-task-steps/help-task-steps';

export function PutYourShiftsOnYourPhonePage() {
  const { t } = useTranslation();

  return (
    <HelpTaskSteps
      task="put-your-shifts-on-your-phone"
      takenOn="phone"
      steps={[
        t('help.putYourShiftsOnYourPhone.steps.open'),
        t('help.putYourShiftsOnYourPhone.steps.androidAsks'),
        t('help.putYourShiftsOnYourPhone.steps.androidMenu'),
        t('help.putYourShiftsOnYourPhone.steps.iphoneShare'),
        t('help.putYourShiftsOnYourPhone.steps.iphoneAdd'),
        t('help.putYourShiftsOnYourPhone.steps.icon'),
      ]}
      tips={[
        t('help.putYourShiftsOnYourPhone.tips.wrongIcon'),
        t('help.putYourShiftsOnYourPhone.tips.private'),
        t('help.putYourShiftsOnYourPhone.tips.notNow'),
        t('help.putYourShiftsOnYourPhone.tips.editActions'),
        t('help.putYourShiftsOnYourPhone.tips.forgotten'),
        t('help.putYourShiftsOnYourPhone.tips.newLink'),
      ]}
    />
  );
}
