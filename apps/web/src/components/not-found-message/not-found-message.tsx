import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { PageMessage, type PageMessageHeading } from '@/components/page-message/page-message';
import { FullSizeButton } from '@/components/full-size-button/full-size-button';

type NotFoundMessageProps = {
  headingAs?: PageMessageHeading;
  otherWayForward?: ReactNode;
};

export function NotFoundMessage({ headingAs = 'h1', otherWayForward }: NotFoundMessageProps) {
  const { t } = useTranslation();

  return (
    <PageMessage title={t('notFound.title')} description={t('notFound.description')} headingAs={headingAs}>
      {otherWayForward}
      <FullSizeButton variant={otherWayForward ? 'outline' : 'default'} asChild>
        <Link to="/">{t('notFound.goHome')}</Link>
      </FullSizeButton>
    </PageMessage>
  );
}
