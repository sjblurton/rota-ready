import type { Shift, StaffMember } from '@rota-ready/shared';
import { useState } from 'react';

export interface SeenRota {
  shifts: Shift[];
  staffMembers: StaffMember[];
}

export function useSeenShifts(shown: SeenRota) {
  const [seen, setSeen] = useState<SeenRota>({ shifts: [], staffMembers: [] });
  return { seen, seeShownShifts: () => setSeen({ shifts: shown.shifts, staffMembers: shown.staffMembers }) };
}
