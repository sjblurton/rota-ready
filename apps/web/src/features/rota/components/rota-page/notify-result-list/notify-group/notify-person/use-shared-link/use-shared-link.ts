import { useState } from 'react';
import { useCopyStaffLink } from '@/features/staff-links/hooks/copy-staff-link/copy-staff-link';

const sharedBy = { copy: 'copied', whatsApp: 'openedInWhatsApp' } as const;

type UseSharedLinkArguments = { token: string; name: string };

export function useSharedLink({ token, name }: UseSharedLinkArguments) {
  const copyStaffLink = useCopyStaffLink();
  const [shared, setShared] = useState<(typeof sharedBy)[keyof typeof sharedBy]>();

  function copy() {
    return copyStaffLink({ token, name, onCopied: () => setShared(sharedBy.copy) });
  }

  function markOpenedInWhatsApp() {
    setShared(sharedBy.whatsApp);
  }

  return { shared, copy, markOpenedInWhatsApp };
}
