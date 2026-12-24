import { useTranslation } from 'react-i18next';
import { AddStaffMemberForm } from '@/features/staff-members/components/add-staff-member-form/add-staff-member-form';
import { AddStaffMemberDialog } from './add-staff-member-dialog/add-staff-member-dialog';
import { StaffMemberLimitCard } from './staff-member-limit-card/staff-member-limit-card';
import { StaffTable } from './staff-table/staff-table';
import { useStaffPage } from './use-staff-page';
import { PageHelpLink } from '@/features/help/components/page-help-link/page-help-link';
import { Card, CardContent, CardHeader, CardTitle } from '@/shadcn/components/ui/card';

export function StaffPage({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const page = useStaffPage(venueId);

  return (
    <div className="flex flex-col gap-6">
      <PageHelpLink task="add-your-staff" />
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{t('staff.title')}</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <StaffTable
            venueId={venueId}
            departmentId={page.departmentId}
            onDepartmentChange={page.setDepartmentId}
            phoneListRef={page.phoneListRef}
          />
        </CardContent>
      </Card>
      {page.isAtLimit && <StaffMemberLimitCard venueId={venueId} />}
      {!page.isAtLimit && !page.isPhone && (
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>{t('staff.add.title')}</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <AddStaffMemberForm venueId={venueId} />
          </CardContent>
        </Card>
      )}
      {page.isPhone && (
        <AddStaffMemberDialog
          venueId={venueId}
          canAdd={!page.isAtLimit}
          isLastPlace={page.isLastPlace}
          onAdded={page.showAllDepartments}
          focusList={page.focusPhoneList}
        />
      )}
    </div>
  );
}
