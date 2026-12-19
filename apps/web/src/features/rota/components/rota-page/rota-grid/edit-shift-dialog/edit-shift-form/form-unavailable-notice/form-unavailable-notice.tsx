import { useFormContext, useWatch } from 'react-hook-form';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { UnavailableDayNotice } from '@/features/rota/components/rota-page/rota-grid/unavailable-day-notice/unavailable-day-notice';
import { useUnavailableOnRota } from '@/features/rota/components/rota-page/rota-grid/unavailable-on-rota/unavailable-on-rota';

export function FormUnavailableNotice({ rotaRef }: { rotaRef: RotaRef }) {
  const { control } = useFormContext<{ staffMemberId: string; date: string }>();
  const [staffMemberId, date] = useWatch({ control, name: ['staffMemberId', 'date'] });
  const { staffMembers } = useRotaWeek(rotaRef);
  const unavailableOn = useUnavailableOnRota(rotaRef);
  const unavailable = unavailableOn({ staffMemberId, localDate: date });
  const name = staffMembers.find(({ id }) => id === staffMemberId)?.name;
  if (!unavailable || !name) return null;
  return <UnavailableDayNotice venueId={rotaRef.venueId} name={name} unavailable={unavailable} />;
}
