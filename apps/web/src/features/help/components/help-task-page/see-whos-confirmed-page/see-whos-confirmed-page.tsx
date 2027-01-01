import { useTranslation } from 'react-i18next';
import { HelpTaskSteps } from '../help-task-steps/help-task-steps';

export function SeeWhosConfirmedPage() {
  const { t } = useTranslation();

  return (
    <HelpTaskSteps
      task="see-whos-confirmed"
      steps={[
        t('help.seeWhosConfirmed.steps.open'),
        t('help.seeWhosConfirmed.steps.answer'),
        t('help.seeWhosConfirmed.steps.needsCover'),
        t('help.seeWhosConfirmed.steps.noReply'),
      ]}
      tips={[
        t('help.seeWhosConfirmed.tips.pending'),
        t('help.seeWhosConfirmed.tips.changed'),
        t('help.seeWhosConfirmed.tips.departments'),
      ]}
      phone={{
        steps: [
          t('help.seeWhosConfirmed.steps.open'),
          t('help.seeWhosConfirmed.phone.steps.answer'),
          t('help.seeWhosConfirmed.phone.steps.needsCover'),
          t('help.seeWhosConfirmed.phone.steps.noReply'),
        ],
        tips: [
          t('help.seeWhosConfirmed.tips.pending'),
          t('help.seeWhosConfirmed.phone.tips.changed'),
          t('help.seeWhosConfirmed.phone.tips.departments'),
        ],
      }}
    />
  );
}
