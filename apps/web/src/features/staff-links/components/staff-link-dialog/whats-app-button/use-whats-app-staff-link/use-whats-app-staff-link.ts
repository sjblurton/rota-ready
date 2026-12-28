import { firstNameOf, type StaffMember } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { staffLinkUrl } from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';
import { whatsAppChatUrl, whatsAppShareUrl } from '@/features/staff-links/utils/whats-app/whats-app';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';

export function useWhatsAppStaffLink(venueId: string, staffMember: StaffMember) {
  const { t } = useTranslation();
  const { data: venue } = useSuspenseQuery(venueQuery(venueId));

  return function whatsAppUrlFor(token: string) {
    const text = t('staffLink.whatsAppMessage', {
      firstName: firstNameOf(staffMember.name),
      venueName: venue.name,
      url: staffLinkUrl(token),
    });
    const chatUrl = whatsAppChatUrl({ phone: staffMember.phone, text });
    return { url: chatUrl ?? whatsAppShareUrl(text), isTheirChat: chatUrl !== null };
  };
}
