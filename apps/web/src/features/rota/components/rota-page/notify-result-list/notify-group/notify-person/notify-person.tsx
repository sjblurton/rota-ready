import { emailStatus, type EmailStatus } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Item } from '@/components/item/item';
import { ItemActions } from '@/components/item-actions/item-actions';
import { ItemContent } from '@/components/item-content/item-content';
import { ItemTitle } from '@/components/item-title/item-title';
import { Badge } from '@/shadcn/components/ui/badge';
import type { NotifiedWeek } from '@/features/rota/components/rota-page/notified-week/notified-week';
import type { PersonToNotify } from '../../person-to-notify';
import { ShiftUpdateLines } from './shift-update-lines/shift-update-lines';
import { ShareStaffLink } from './share-staff-link/share-staff-link';

const variants = {
  sent: 'secondary',
  no_email: 'outline',
  failed: 'destructive',
} as const satisfies Record<EmailStatus, string>;

interface NotifyPersonProps {
  timeZone: string;
  week: NotifiedWeek;
  person: PersonToNotify;
}

export function NotifyPerson({ timeZone, week, person }: NotifyPersonProps) {
  const { t } = useTranslation();
  const { name, phone = null, status, staffLinkToken, updates = [] } = person;

  return (
    <Item role="listitem" layout="ruled">
      <ItemContent layout="shrinking">
        <ItemTitle look="name" showsAll>
          {name}
        </ItemTitle>
        {status !== emailStatus.sent && <ShiftUpdateLines timeZone={timeZone} updates={updates} />}
      </ItemContent>
      {status && (
        <ItemActions>
          <Badge variant={variants[status]}>{t(`rota.emails.status.${status}`)}</Badge>
        </ItemActions>
      )}
      {staffLinkToken && <ShareStaffLink week={week} name={name} phone={phone} token={staffLinkToken} />}
    </Item>
  );
}
