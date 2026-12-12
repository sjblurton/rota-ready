export type ShiftNeedEdge = 'start' | 'end';

interface OpeningHoursTickbox {
  tickbox: 'fromOpening' | 'untilClose';
  time: 'startTime' | 'endTime';
  label: 'shiftNeeds.form.fromOpening' | 'shiftNeeds.form.untilClose';
}

export const openingHoursTickboxes: Record<ShiftNeedEdge, OpeningHoursTickbox> = {
  start: { tickbox: 'fromOpening', time: 'startTime', label: 'shiftNeeds.form.fromOpening' },
  end: { tickbox: 'untilClose', time: 'endTime', label: 'shiftNeeds.form.untilClose' },
};
