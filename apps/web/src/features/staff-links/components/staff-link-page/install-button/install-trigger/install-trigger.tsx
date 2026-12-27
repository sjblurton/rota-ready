import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { FullSizeButton } from '@/components/full-size-button/full-size-button';

const looks = {
  card: { variant: 'default', className: 'w-full' },
  link: { variant: 'link', className: 'self-center max-lg:min-h-11' },
} as const;

export type InstallTriggerLook = keyof typeof looks;

interface InstallTriggerProps extends ComponentProps<'button'> {
  look: InstallTriggerLook;
}

export function InstallTrigger({ look, ...buttonProps }: InstallTriggerProps) {
  const { t } = useTranslation();

  return (
    <FullSizeButton type="button" {...looks[look]} {...buttonProps}>
      {t('staffLink.install.button')}
    </FullSizeButton>
  );
}
