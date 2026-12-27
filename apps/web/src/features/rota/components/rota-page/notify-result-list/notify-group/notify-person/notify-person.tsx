import { emailStatus, firstNameOf, formatLocalDate, type EmailStatus } from '@rota-ready/shared';
import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Item } from '@/components/item/item';
import { ItemActions } from '@/components/item-actions/item-actions';
import { ItemContent } from '@/components/item-content/item-content';
import { ItemDescription } from '@/components/item-description/item-description';
import { ItemFooter } from '@/components/item-footer/item-footer';
import { ItemTitle } from '@/components/item-title/item-title';
import { staffLinkUrl } from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';
import { whatsAppChatUrl } from '@/features/staff-links/utils/whats-app/whats-app';
import { Badge } from '@/shadcn/components/ui/badge';
import { Button } from '@/shadcn/components/ui/button';
import type { NotifiedWeek } from '@/features/rota/components/rota-page/notified-week/notified-week';
import type { PersonToNotify } from '../../person-to-notify';
import { ShiftUpdateLines } from './shift-update-lines/shift-update-lines';
import { useSharedLink } from './use-shared-link/use-shared-link';

const variants = {
  sent: 'secondary',
  no_email: 'outline',
  failed: 'destructive',
} as const satisfies Record<EmailStatus, string>;

const BUTTON_SIZE = 'max-lg:h-11 max-lg:px-2 max-lg:text-base';

interface NotifyPersonProps {
  timeZone: string;
  week: NotifiedWeek;
  person: PersonToNotify;
}

export function NotifyPerson({ timeZone, week, person }: NotifyPersonProps) {
  const { t } = useTranslation();
  const { name, phone, status, staffLinkToken, updates = [] } = person;
  const { shared, copy, markOpenedInWhatsApp } = useSharedLink({ token: staffLinkToken, name });
  const url = staffLinkUrl(staffLinkToken);
  const whatsAppUrl = whatsAppChatUrl({
    phone,
    text: t(`rota.notify.whatsApp.person.${week.news}`, {
      firstName: firstNameOf(name),
      venueName: week.venueName,
      date: formatLocalDate(week.weekStart),
      url,
    }),
  });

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
      <ItemFooter>
        <div className="grid w-full grid-cols-3 gap-2 lg:flex">
          <Button
            variant="outline"
            size="sm"
            className={BUTTON_SIZE}
            aria-label={t('rota.notify.copyLabel', { name })}
            onClick={() => void copy()}
          >
            {t('staffLink.copy')}
          </Button>
          <Button variant="outline" size="sm" className={BUTTON_SIZE} asChild>
            <a href={url} target="_blank" rel="noreferrer" aria-label={t('rota.notify.openLabel', { name })}>
              {t('staffLink.open')}
            </a>
          </Button>
          {whatsAppUrl && (
            <Button variant="outline" size="sm" className={BUTTON_SIZE} asChild>
              <a
                href={whatsAppUrl}
                target="_blank"
                rel="noreferrer"
                aria-label={t('rota.notify.whatsAppLabel', { name })}
                onClick={markOpenedInWhatsApp}
              >
                {t('staffLink.whatsApp')}
              </a>
            </Button>
          )}
        </div>
        {shared && (
          <ItemDescription>
            <Check aria-hidden className="mr-1 inline size-4" />
            {t(`rota.notify.shared.${shared}`)}
          </ItemDescription>
        )}
      </ItemFooter>
    </Item>
  );
}
