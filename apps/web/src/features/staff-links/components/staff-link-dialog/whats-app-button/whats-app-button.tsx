import type { StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { useWhatsAppStaffLink } from './use-whats-app-staff-link/use-whats-app-staff-link';

interface WhatsAppButtonProps {
  venueId: string;
  staffMember: StaffMember;
  token: string;
}

export function WhatsAppButton({ venueId, staffMember, token }: WhatsAppButtonProps) {
  const { t } = useTranslation();
  const whatsAppFor = useWhatsAppStaffLink(venueId, staffMember);
  const { url, isTheirChat } = whatsAppFor(token);

  return (
    <Button variant="outline" asChild>
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        aria-label={isTheirChat ? undefined : t('staffLink.chooseInWhatsAppLabel', { name: staffMember.name })}
      >
        {t(isTheirChat ? 'staffLink.whatsApp' : 'staffLink.chooseInWhatsApp')}
      </a>
    </Button>
  );
}
