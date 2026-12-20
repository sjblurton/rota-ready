import { localDateOf, rotaStatus, type Shift } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { shownResponse } from '@/features/staff-links/utils/shown-response/shown-response';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

type UsePhoneShiftMarksArguments = { rotaRef: RotaRef; shift: Shift; warned: boolean };

export function usePhoneShiftMarks({ rotaRef, shift, warned }: UsePhoneShiftMarksArguments) {
  const { t } = useTranslation();
  const { status, closedDates, timeZone, staffMembers } = useRotaWeek(rotaRef);
  const unusualRole = shift.roleId !== staffMembers.find(({ id }) => id === shift.staffMemberId)?.usualRole.id;
  const published = status === rotaStatus.published;
  const warning = warned || shift.noCloseTime || shift.notFollowingClose;
  const note = Boolean(shift.notes);
  const response = published ? shownResponse(shift.response, shift.started) : null;
  const closed = closedDates.includes(localDateOf(new Date(shift.startsAt), timeZone));
  const changed = published && shift.changed;
  const words = [
    ...(shift.noCloseTime ? [t('rota.noCloseTime')] : []),
    ...(shift.notFollowingClose ? [t('rota.notFollowingClose')] : []),
    ...(response ? [t(`shiftResponse.${response}`)] : []),
    ...(closed ? [t('rota.venueClosed')] : []),
    ...(changed ? [t('rota.changed')] : []),
    ...(shift.drafted ? [t('rota.draft.draftedBadge')] : []),
  ];
  const names = [
    ...(warning ? [t('rota.phone.hasWarning')] : []),
    ...words,
    ...(note ? [t('rota.phone.hasNote')] : []),
    ...(unusualRole ? [t('rota.phone.role', { role: shift.role })] : []),
  ];
  return { warning, note, response, closed, changed, drafted: shift.drafted, words, names, timeZone };
}
