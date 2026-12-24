import type { Department } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { useIsSavingCloseDownTime } from '@/features/departments/queries/department-mutations/department-mutations';
import { PhoneLine } from '@/components/phone-line/phone-line';
import { CloseDownPhoneForm } from './close-down-phone-form/close-down-phone-form';

type CloseDownPhoneLineProps = { venueId: string; department: Department };

export function CloseDownPhoneLine({ venueId, department }: CloseDownPhoneLineProps) {
  const { t } = useTranslation();
  const isSaving = useIsSavingCloseDownTime({ venueId, departmentId: department.id });

  return (
    <PhoneLine
      heading={t('closeDownTime.label')}
      summary={t('openingHours.onPhone.closeDownSummary', { count: department.closeDownMinutes })}
      title={t('closeDownTime.label')}
      isSaving={isSaving}
    >
      {(close) => <CloseDownPhoneForm venueId={venueId} department={department} onDone={close} />}
    </PhoneLine>
  );
}
