import { useTranslation } from 'react-i18next';
import { planAllows } from '@rota-ready/shared';
import { HelpTaskSteps } from '../help-task-steps/help-task-steps';

export function AddYourStaffPage() {
  const { t } = useTranslation();

  return (
    <HelpTaskSteps
      task="add-your-staff"
      steps={[
        t('help.addYourStaff.steps.add'),
        t('help.addYourStaff.steps.roles'),
        t('help.addYourStaff.steps.hours'),
        t('help.addYourStaff.steps.note'),
        t('help.addYourStaff.steps.unavailable'),
      ]}
      tips={[
        t('help.addYourStaff.tips.unavailable'),
        t('help.addYourStaff.tips.archive', { staffMemberLimit: planAllows.free.staffMemberLimit }),
      ]}
    />
  );
}
