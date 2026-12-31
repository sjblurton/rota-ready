import {
  formatShortWeekday,
  localDateOf,
  type StaffLinkRota,
  type StaffLinkRotaPerson,
  type StaffLinkRotaShift,
} from '@rota-ready/shared';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';

interface DatedShift extends StaffLinkRotaShift {
  date: string;
}

type ShiftsOfArguments = { shifts: StaffLinkRotaShift[]; staffMemberId: string; timeZone: string };

function shiftsOf({ shifts, staffMemberId, timeZone }: ShiftsOfArguments): DatedShift[] {
  return shifts
    .filter((shift) => shift.staffMemberId === staffMemberId)
    .toSorted((a, b) => a.startsAt.localeCompare(b.startsAt))
    .map((shift) => ({ ...shift, date: localDateOf(new Date(shift.startsAt), timeZone) }));
}

type OtherRolesNoteOfArguments = { person: StaffLinkRotaPerson; shifts: DatedShift[]; t: TFunction };

function otherRolesNoteOf({ person, shifts, t }: OtherRolesNoteOfArguments) {
  return shifts
    .flatMap(({ date, role }) => {
      if (!role || role === person.role) {
        return [];
      }
      return t('staffLink.wholeRota.otherRole', { day: formatShortWeekday(date), role });
    })
    .join(' · ');
}

type UseWholeRotaRowsArguments = { rota: StaffLinkRota; timeZone: string; ownId: string };

export function useWholeRotaRows({ rota, timeZone, ownId }: UseWholeRotaRowsArguments) {
  const { t } = useTranslation();
  return rota.staff.map((person) => {
    const shifts = shiftsOf({ shifts: rota.shifts, staffMemberId: person.id, timeZone });
    return { person, isOwn: person.id === ownId, shifts, otherRolesNote: otherRolesNoteOf({ person, shifts, t }) };
  });
}
