import { planAllows } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { AddStaffMemberForm } from '@/features/staff-members/add-staff-member-form';
import { StaffMemberLimitCard } from '@/features/staff-members/staff-member-limit-card';
import { StaffTable } from '@/features/staff-members/staff-table';
import { PageLoadError } from '@/components/page-load-error';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { departmentsQuery } from '@/features/departments/department-queries';
import { rolesQuery } from '@/features/staff-members/role-queries';
import { staffMembersQuery } from '@/features/staff-members/staff-member-queries';
import { unavailableDatesQuery } from '@/features/unavailable-dates/unavailable-date-queries';
import { unavailableEveryWeekQuery } from '@/features/unavailable-every-week/unavailable-every-week-queries';
import { venueQuery } from '@/features/venues/venue-queries';

export const Route = createFileRoute('/_authenticated/venues/$venueId/staff')({
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.query(staffMembersQuery(params.venueId)),
      context.queryClient.query(rolesQuery(params.venueId)),
      context.queryClient.query(departmentsQuery(params.venueId)),
      context.queryClient.query(unavailableDatesQuery(params.venueId)),
      context.queryClient.query(unavailableEveryWeekQuery(params.venueId)),
    ]),
  errorComponent: PageLoadError,
  component: StaffPage,
});

function StaffPage() {
  const { t } = useTranslation();
  const { venueId } = Route.useParams();
  const { data: staffMembers } = useSuspenseQuery(staffMembersQuery(venueId));
  const { data: venue } = useSuspenseQuery(venueQuery(venueId));

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{t('staff.title')}</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <StaffTable venueId={venueId} />
        </CardContent>
      </Card>
      {staffMembers.length >= planAllows[venue.plan].staffMemberLimit ? (
        <StaffMemberLimitCard venueId={venueId} />
      ) : (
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
    </div>
  );
}
