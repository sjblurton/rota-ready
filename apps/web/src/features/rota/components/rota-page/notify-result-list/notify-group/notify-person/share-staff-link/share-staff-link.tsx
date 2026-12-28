import { firstNameOf, formatLocalDate } from '@rota-ready/shared';
import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ItemDescription } from '@/components/item-description/item-description';
import { ItemFooter } from '@/components/item-footer/item-footer';
import { staffLinkUrl } from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';
import { whatsAppChatUrl, whatsAppShareUrl } from '@/features/staff-links/utils/whats-app/whats-app';
import { Button } from '@/shadcn/components/ui/button';
import { cn } from '@/shadcn/lib/utils';
import { rotaNews, type NotifiedWeek } from '@/features/rota/components/rota-page/notified-week/notified-week';
import { useSharedLink } from './use-shared-link/use-shared-link';

const BUTTON_SIZE = 'max-lg:h-11 max-lg:px-2 max-lg:text-base';

interface ShareStaffLinkProps {
  week: NotifiedWeek;
  name: string;
  phone: string | null;
  token: string;
}

export function ShareStaffLink({ week, name, phone, token }: ShareStaffLinkProps) {
  const { t } = useTranslation();
  const { shared, copy, markOpenedInWhatsApp } = useSharedLink({ token, name });
  const url = staffLinkUrl(token);
  const messageValues = {
    firstName: firstNameOf(name),
    venueName: week.venueName,
    date: formatLocalDate(week.weekStart),
    url,
  };
  const text =
    week.news === rotaNews.published && week.departmentName
      ? t('rota.notify.whatsApp.person.published_department', { ...messageValues, department: week.departmentName })
      : t(`rota.notify.whatsApp.person.${week.news}`, messageValues);
  const chatUrl = whatsAppChatUrl({ phone, text });

  return (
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
        <Button variant="outline" size="sm" className={cn(BUTTON_SIZE, !chatUrl && 'col-span-3')} asChild>
          <a
            href={chatUrl ?? whatsAppShareUrl(text)}
            target="_blank"
            rel="noreferrer"
            aria-label={t(chatUrl ? 'rota.notify.whatsAppLabel' : 'staffLink.chooseInWhatsAppLabel', { name })}
            onClick={markOpenedInWhatsApp}
          >
            {t(chatUrl ? 'staffLink.whatsApp' : 'staffLink.chooseInWhatsApp')}
          </a>
        </Button>
      </div>
      {shared && (
        <ItemDescription>
          <Check aria-hidden className="mr-1 inline size-4" />
          {t(`rota.notify.shared.${shared}`)}
        </ItemDescription>
      )}
    </ItemFooter>
  );
}
