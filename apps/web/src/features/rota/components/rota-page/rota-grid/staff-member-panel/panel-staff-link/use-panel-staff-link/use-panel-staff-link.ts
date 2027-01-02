import { useIsManagerOf } from '@/features/venues/hooks/use-is-manager-of/use-is-manager-of';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';

export function usePanelStaffLink(venueId: string) {
  const isPhone = usePhoneLayout();
  const isManager = useIsManagerOf(venueId);
  const layout = isPhone ? '[&>button]:min-h-12.5 [&>button]:text-base [&>button]:font-semibold' : 'items-start';

  return { isOffered: !isManager, layout };
}
