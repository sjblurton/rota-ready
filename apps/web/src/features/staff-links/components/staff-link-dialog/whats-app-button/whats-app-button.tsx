import type { StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { HeldBackAnchor } from '../held-back-anchor/held-back-anchor';
import { useWhatsAppStaffLink } from './use-whats-app-staff-link/use-whats-app-staff-link';

interface WhatsAppButtonProps {
  venueId: string;
  staffMember: StaffMember;
  token: string;
  isHeldBack: boolean;
}

export function WhatsAppButton({ venueId, staffMember, token, isHeldBack }: WhatsAppButtonProps) {
  const { t } = useTranslation();
  const whatsAppFor = useWhatsAppStaffLink(venueId, staffMember);
  const { url, isTheirChat } = whatsAppFor(token);

  return (
    <Button variant="outline" className="aria-disabled:opacity-50" asChild>
      <HeldBackAnchor
        isHeldBack={isHeldBack}
        href={url}
        target="_blank"
        rel="noreferrer"
        aria-label={isTheirChat ? undefined : t('staffLink.chooseInWhatsAppLabel', { name: staffMember.name })}
      >
        {t(isTheirChat ? 'staffLink.whatsApp' : 'staffLink.chooseInWhatsApp')}
      </HeldBackAnchor>
    </Button>
  );
}
