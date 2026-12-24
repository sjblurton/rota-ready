import { Link } from '@tanstack/react-router';
import { Menu } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Dialog } from '@/components/dialog/dialog';
import { useIsOperator } from '@/features/operator/hooks/use-is-operator/use-is-operator';
import { UpgradeToProContent } from '@/features/plans/components/upgrade-to-pro-content/upgrade-to-pro-content';
import { useIsManager } from '@/features/venues/hooks/use-is-manager/use-is-manager';
import { Button } from '@/shadcn/components/ui/button';
import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shadcn/components/ui/dropdown-menu';
import { BackClosingMenu } from './back-closing-menu/back-closing-menu';

interface PhoneHeaderMenuProps {
  email?: string | undefined;
  onLogOut: () => void;
}

const item = 'min-h-11 px-2.5 text-base';

export function PhoneHeaderMenu({ email, onLogOut }: PhoneHeaderMenuProps) {
  const { t } = useTranslation();
  const isManager = useIsManager(true);
  const isOperator = useIsOperator();
  const [isUpgradeOpen, setIsUpgradeOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  function leaveFocusInTheDialog(event: Event) {
    if (isUpgradeOpen) {
      event.preventDefault();
    }
  }

  function giveFocusBackToTheMenuButton(event: Event) {
    event.preventDefault();
    menuButton.current?.focus();
  }

  return (
    <>
      <BackClosingMenu>
        <DropdownMenuTrigger asChild>
          <Button ref={menuButton} variant="ghost" className="size-11" aria-label={t('app.menu')}>
            <Menu aria-hidden className="size-5.5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-62.5 p-1.5" onCloseAutoFocus={leaveFocusInTheDialog}>
          {email && (
            <>
              <DropdownMenuLabel className="truncate px-2.5 py-2 text-sm font-normal">{email}</DropdownMenuLabel>
              <DropdownMenuSeparator />
            </>
          )}
          {!isManager && (
            <DropdownMenuItem className={item} onSelect={() => setIsUpgradeOpen(true)}>
              {t('plans.upgrade.button')}
            </DropdownMenuItem>
          )}
          {isOperator && (
            <DropdownMenuItem asChild className={item}>
              <Link to="/operator">{t('operator.link')}</Link>
            </DropdownMenuItem>
          )}
          <DropdownMenuItem asChild className={item}>
            <Link to="/help">{t('help.link')}</Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild className={item}>
            <Link to="/privacy">{t('privacy.link')}</Link>
          </DropdownMenuItem>
          <DropdownMenuItem className={item} onSelect={onLogOut}>
            {t('auth.logOut')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </BackClosingMenu>
      <Dialog open={isUpgradeOpen} onOpenChange={setIsUpgradeOpen}>
        <UpgradeToProContent onCloseAutoFocus={giveFocusBackToTheMenuButton} />
      </Dialog>
    </>
  );
}
