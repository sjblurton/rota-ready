import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { FirstSteps } from './first-steps/first-steps';
import { SettingsMenu } from './settings-menu/settings-menu';
import { SettingsOnComputer } from './settings-on-computer/settings-on-computer';

export function VenueSettingsPage({ venueId }: { venueId: string }) {
  const isPhone = usePhoneLayout();

  return (
    <div className="flex flex-col gap-4 lg:gap-6">
      <FirstSteps venueId={venueId} />
      {isPhone ? <SettingsMenu venueId={venueId} /> : <SettingsOnComputer venueId={venueId} />}
    </div>
  );
}
