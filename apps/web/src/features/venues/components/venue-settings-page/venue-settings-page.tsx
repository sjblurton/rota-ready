import { usePhoneLayout } from '@/features/rota/hooks/phone-layout/phone-layout';
import { SettingsMenu } from './settings-menu/settings-menu';
import { SettingsOnComputer } from './settings-on-computer/settings-on-computer';

export function VenueSettingsPage({ venueId }: { venueId: string }) {
  const isPhone = usePhoneLayout();

  if (isPhone) {
    return <SettingsMenu venueId={venueId} />;
  }
  return <SettingsOnComputer venueId={venueId} />;
}
