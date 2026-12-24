import { Link } from '@tanstack/react-router';
import { CircleHelp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { PhoneHeaderMenu } from './phone-header-menu/phone-header-menu';
import { usePhoneHeader } from './use-phone-header/use-phone-header';

interface PhoneHeaderProps {
  email?: string | undefined;
  onLogOut: () => void;
}

export function PhoneHeader({ email, onLogOut }: PhoneHeaderProps) {
  const { t } = useTranslation();
  const { venueName, helpTask } = usePhoneHeader();
  const helpLabel = helpTask
    ? t('help.howDoesThisWorkTask', { task: t(helpTask.titleKey) })
    : t('help.howDoesThisWork');

  return (
    <header data-slot="phone-header" className="border-b">
      <div className="flex h-11.5 items-center gap-2 pr-1.5 pl-4">
        <Link to="/" aria-label={t('app.homeLink')} className="shrink-0">
          <img src="/favicon.svg" alt="" className="size-6" />
        </Link>
        {venueName ? (
          <h1 className="min-w-0 flex-1 truncate text-base font-semibold">{venueName}</h1>
        ) : (
          <p className="min-w-0 flex-1 truncate font-semibold">{t('app.name')}</p>
        )}
        <Button asChild variant="ghost" className="size-11">
          {helpTask ? (
            <Link
              to="/help/$task"
              params={{ task: helpTask.slug }}
              target="_blank"
              rel="noopener"
              aria-label={helpLabel}
            >
              <CircleHelp aria-hidden className="size-5.5" />
            </Link>
          ) : (
            <Link to="/help" aria-label={helpLabel}>
              <CircleHelp aria-hidden className="size-5.5" />
            </Link>
          )}
        </Button>
        <PhoneHeaderMenu email={email} onLogOut={onLogOut} />
      </div>
    </header>
  );
}
