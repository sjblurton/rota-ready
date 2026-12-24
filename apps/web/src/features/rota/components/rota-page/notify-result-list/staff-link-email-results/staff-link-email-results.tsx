import { emailStatus, type EmailStatus, type StaffLinkEmail, type StaffLinkEmailWithUpdates } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { ShiftUpdateLines } from '../shift-update-lines/shift-update-lines';
import { Button } from '@/shadcn/components/ui/button';
import { useCopyStaffLink } from '@/features/staff-links/hooks/copy-staff-link/copy-staff-link';
import { Alert, AlertDescription } from '@/shadcn/components/ui/alert';
import { Badge } from '@/shadcn/components/ui/badge';
import { Item } from '@/components/item/item';
import { ItemActions } from '@/components/item-actions/item-actions';
import { ItemContent } from '@/components/item-content/item-content';
import { ItemGroup } from '@/components/item-group/item-group';
import { ItemTitle } from '@/components/item-title/item-title';

const variants = {
  sent: 'secondary',
  no_email: 'outline',
  failed: 'destructive',
} as const satisfies Record<EmailStatus, string>;

interface StaffLinkEmailResultsProps {
  timeZone: string;
  emails: (StaffLinkEmail & Partial<Pick<StaffLinkEmailWithUpdates, 'updates'>>)[];
}

export function StaffLinkEmailResults({ timeZone, emails }: StaffLinkEmailResultsProps) {
  const { t } = useTranslation();
  const copyStaffLink = useCopyStaffLink();

  if (emails.length === 0) {
    return null;
  }

  return (
    <>
      <ItemGroup aria-label={t('rota.emails.label')} layout="scrolling-cards">
        {emails.map(({ staffMemberId, name, status, staffLinkToken, updates = [] }) => (
          <Item key={staffMemberId} role="listitem" variant="outline" size="sm" layout="one-line-on-computer">
            <ItemContent layout="own-line-on-phone">
              <ItemTitle>{name}</ItemTitle>
              <ShiftUpdateLines timeZone={timeZone} updates={updates} />
            </ItemContent>
            <ItemActions>
              <Badge variant={variants[status]}>{t(`rota.emails.status.${status}`)}</Badge>
              {staffLinkToken && (
                <Button
                  variant="outline"
                  size="sm"
                  aria-label={t('rota.notify.copyLabel', { name })}
                  onClick={() => void copyStaffLink(staffLinkToken)}
                >
                  {t('staffLink.copy')}
                </Button>
              )}
            </ItemActions>
          </Item>
        ))}
      </ItemGroup>
      {emails.some(({ status }) => status !== emailStatus.sent) && (
        <Alert variant="destructive">
          <AlertDescription>{t('rota.emails.someNotSent')}</AlertDescription>
        </Alert>
      )}
    </>
  );
}
