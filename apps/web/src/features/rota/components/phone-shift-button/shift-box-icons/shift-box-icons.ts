import { shiftResponse } from '@rota-ready/shared';
import type { ShownResponse } from '@/features/staff-links/utils/shown-response/shown-response';

export type ShiftBoxIcon = 'needsCover' | 'notSeen' | 'changed' | 'note' | 'seen';

const iconsOnABox = 2;

type ShiftBoxIconsArguments = { response: ShownResponse | null; changed: boolean; note: boolean };

export function shiftBoxIcons({ response, changed, note }: ShiftBoxIconsArguments) {
  const all: (ShiftBoxIcon | false)[] = [
    response === 'needsCover' && 'needsCover',
    (response === shiftResponse.pending || response === 'noReply') && 'notSeen',
    changed && 'changed',
    note && 'note',
    response === shiftResponse.confirmed && 'seen',
  ];
  const marked = all.filter((icon) => icon !== false);
  return { icons: marked.slice(0, iconsOnABox), more: Math.max(marked.length - iconsOnABox, 0) };
}
