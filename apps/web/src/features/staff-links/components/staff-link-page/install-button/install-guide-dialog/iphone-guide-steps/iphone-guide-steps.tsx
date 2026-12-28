import { ShareIcon, SquarePlusIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { GuideStep } from '../guide-step/guide-step';

export function IphoneGuideSteps() {
  const { t } = useTranslation();

  return (
    <>
      <GuideStep icon={ShareIcon} iconName={t('staffLink.install.iphone.shareIcon')}>
        {t('staffLink.install.iphone.share')}
      </GuideStep>
      <GuideStep icon={SquarePlusIcon} iconName={t('staffLink.install.iphone.addIcon')}>
        {t('staffLink.install.iphone.add')}
      </GuideStep>
    </>
  );
}
