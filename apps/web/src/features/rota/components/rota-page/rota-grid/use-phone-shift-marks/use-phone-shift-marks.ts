import { localDateOf, rotaStatus, type Shift } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { shownResponse } from '@/features/staff-links/utils/shown-response/shown-response';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

type UsePhoneShiftMarksArguments = { rotaRef: RotaRef; shift: Shift; warned: boolean };

export function usePhoneShiftMarks({ rotaRef, shift, warned }: UsePhoneShiftMarksArguments) {
  const { t } = useTranslation();
  const { status, closedDates, timeZone, staffMembers } = useRotaWeek(rotaRef);
  const isUnusualRole = shift.roleId !== staffMembers.find(({ id }) => id === shift.staffMemberId)?.usualRole.id;
  const isPublished = status === rotaStatus.published;
  const hasWarning = Boolean(warned || shift.noCloseTime || shift.notFollowingClose);
  const hasNote = Boolean(shift.notes);
  const response = isPublished ? shownResponse(shift.response, shift.started) : null;
  const isClosed = closedDates.includes(localDateOf(new Date(shift.startsAt), timeZone));
  const isChanged = isPublished && shift.changed;
  const words = [
    ...(shift.noCloseTime ? [t('rota.noCloseTime')] : []),
    ...(shift.notFollowingClose ? [t('rota.notFollowingClose')] : []),
    ...(response ? [t(`shiftResponse.${response}`)] : []),
    ...(isClosed ? [t('rota.venueClosed')] : []),
    ...(isChanged ? [t('rota.changed')] : []),
    ...(shift.drafted ? [t('rota.draft.draftedBadge')] : []),
  ];
  const names = [
    ...(hasWarning ? [t('rota.phone.hasWarning')] : []),
    ...words,
    ...(hasNote ? [t('rota.phone.hasNote')] : []),
    ...(isUnusualRole ? [t('rota.phone.role', { role: shift.role })] : []),
  ];
  return {
    warning: hasWarning,
    note: hasNote,
    response,
    closed: isClosed,
    changed: isChanged,
    drafted: shift.drafted === true,
    words,
    names,
    timeZone,
  };
}
