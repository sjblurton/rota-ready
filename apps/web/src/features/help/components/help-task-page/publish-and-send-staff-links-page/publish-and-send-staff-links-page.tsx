import { useTranslation } from 'react-i18next';
import { HelpTaskSteps } from '../help-task-steps/help-task-steps';

export function PublishAndSendStaffLinksPage() {
  const { t } = useTranslation();

  return (
    <HelpTaskSteps
      task="publish-and-send-staff-links"
      steps={[
        t('help.publishAndSendStaffLinks.steps.publish'),
        t('help.publishAndSendStaffLinks.steps.confirm'),
        t('help.publishAndSendStaffLinks.steps.copy'),
        t('help.publishAndSendStaffLinks.steps.send'),
        t('help.publishAndSendStaffLinks.steps.later'),
      ]}
      tips={[
        t('help.publishAndSendStaffLinks.tips.check'),
        t('help.publishAndSendStaffLinks.tips.departments'),
        t('help.publishAndSendStaffLinks.tips.private'),
        t('help.publishAndSendStaffLinks.tips.stable'),
        t('help.publishAndSendStaffLinks.tips.pro'),
      ]}
      phone={{
        steps: [
          t('help.publishAndSendStaffLinks.phone.steps.publish'),
          t('help.publishAndSendStaffLinks.phone.steps.confirm'),
          t('help.publishAndSendStaffLinks.phone.steps.copy'),
          t('help.publishAndSendStaffLinks.phone.steps.send'),
          t('help.publishAndSendStaffLinks.phone.steps.later'),
        ],
        tips: [
          t('help.publishAndSendStaffLinks.tips.check'),
          t('help.publishAndSendStaffLinks.phone.tips.departments'),
          t('help.publishAndSendStaffLinks.tips.private'),
          t('help.publishAndSendStaffLinks.phone.tips.stable'),
          t('help.publishAndSendStaffLinks.tips.pro'),
        ],
      }}
    />
  );
}
