import { emailStatus, type EmailStatus } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Item } from '@/components/item/item';
import { ItemActions } from '@/components/item-actions/item-actions';
import { ItemContent } from '@/components/item-content/item-content';
import { ItemTitle } from '@/components/item-title/item-title';
import { useCopyStaffLink } from '@/features/staff-links/hooks/copy-staff-link/copy-staff-link';
import { Badge } from '@/shadcn/components/ui/badge';
import { Button } from '@/shadcn/components/ui/button';
import type { PersonToNotify } from '../../person-to-notify';
import { ShiftUpdateLines } from './shift-update-lines/shift-update-lines';

const variants = {
  sent: 'secondary',
  no_email: 'outline',
  failed: 'destructive',
} as const satisfies Record<EmailStatus, string>;

interface NotifyPersonProps {
  timeZone: string;
  person: PersonToNotify;
}

export function NotifyPerson({ timeZone, person }: NotifyPersonProps) {
  const { t } = useTranslation();
  const copyStaffLink = useCopyStaffLink();
  const { name, status, staffLinkToken, updates = [] } = person;

  return (
    <Item role="listitem" layout="ruled">
      <ItemContent layout="shrinking">
        <ItemTitle look="name" showsAll>
          {name}
        </ItemTitle>
        {status !== emailStatus.sent && <ShiftUpdateLines timeZone={timeZone} updates={updates} />}
      </ItemContent>
      <ItemActions>
        {status && <Badge variant={variants[status]}>{t(`rota.emails.status.${status}`)}</Badge>}
        {staffLinkToken && (
          <Button
            variant="outline"
            size="sm"
            className="max-lg:h-11 max-lg:px-3 max-lg:text-base"
            aria-label={t('rota.notify.copyLabel', { name })}
            onClick={() => void copyStaffLink(staffLinkToken)}
          >
            {t('staffLink.copy')}
          </Button>
        )}
      </ItemActions>
    </Item>
  );
}
