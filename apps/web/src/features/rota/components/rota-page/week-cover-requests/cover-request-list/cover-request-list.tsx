import type { Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { coverRequestButtonId } from '../../focus-target-ids/focus-target-ids';
import { useRotaFocusTargets } from '../../use-rota-focus-targets/use-rota-focus-targets';
import { CoverRequestButton } from './cover-request-button/cover-request-button';
import type { CoverRequestLine } from '../use-week-cover-requests/use-week-cover-requests';

interface CoverRequestListProps {
  requests: CoverRequestLine[];
  isShortWording: boolean;
  rowRef: Ref<HTMLLIElement>;
  onOpen: (request: CoverRequestLine) => void;
}

export function CoverRequestList({ requests, isShortWording, rowRef, onOpen }: CoverRequestListProps) {
  const { t } = useTranslation();
  const focusTargets = useRotaFocusTargets();

  function labelOf({ name = t('rota.coverRequests.someone'), department, day }: CoverRequestLine) {
    if (isShortWording) {
      return department
        ? t('rota.coverRequests.lineInDepartment', { name, department, day })
        : t('rota.coverRequests.line', { name, day });
    }
    return department
      ? t('rota.coverRequests.oneInDepartment', { name, department, day })
      : t('rota.coverRequests.one', { name, day });
  }

  return (
    <ul>
      {requests.map((request) => (
        <li key={request.shiftId} ref={rowRef} data-shift-id={request.shiftId}>
          <CoverRequestButton
            ref={focusTargets.register(coverRequestButtonId(request.shiftId))}
            label={labelOf(request)}
            onClick={() => onOpen(request)}
          />
        </li>
      ))}
    </ul>
  );
}
