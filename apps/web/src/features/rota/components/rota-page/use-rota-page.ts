import { useState } from 'react';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useIsManagerOf } from '@/features/venues/hooks/use-is-manager-of/use-is-manager-of';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { useElementReferences } from '@/lib/use-element-references/use-element-references';
import type { OpenedShift } from './use-opened-shift/use-opened-shift';
import { useRefreshingRota } from './use-refreshing-rota/use-refreshing-rota';

export function useRotaPage(rotaRef: RotaRef) {
  const rota = useRefreshingRota(rotaRef);
  const isPhone = usePhoneLayout();
  const isManager = useIsManagerOf(rotaRef.venueId);
  const focusTargets = useElementReferences();
  const [opened, setOpened] = useState<OpenedShift | null>(null);

  return { rota, isPhone, offersHelp: !isManager, focusTargets, opened, setOpened };
}
