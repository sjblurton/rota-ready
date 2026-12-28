import { EllipsisVerticalIcon, SquarePlusIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { GuideStep } from '../guide-step/guide-step';

export function AndroidGuideSteps() {
  const { t } = useTranslation();

  return (
    <>
      <GuideStep icon={EllipsisVerticalIcon} iconName={t('staffLink.install.android.menuIcon')}>
        {t('staffLink.install.android.menu')}
      </GuideStep>
      <GuideStep icon={SquarePlusIcon} iconName={t('staffLink.install.android.addIcon')}>
        {t('staffLink.install.android.add')}
      </GuideStep>
    </>
  );
}
