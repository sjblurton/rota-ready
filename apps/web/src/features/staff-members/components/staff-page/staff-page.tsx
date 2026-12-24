import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AddStaffMemberForm } from '@/features/staff-members/components/add-staff-member-form/add-staff-member-form';
import { StaffMemberLimitCard } from './staff-member-limit-card/staff-member-limit-card';
import { StaffTable } from './staff-table/staff-table';
import { PageHelpLink } from '@/features/help/components/page-help-link/page-help-link';
import { Card, CardContent, CardHeader, CardTitle } from '@/shadcn/components/ui/card';
import { isAtStaffMemberLimit } from '@/features/staff-members/utils/is-at-staff-member-limit/is-at-staff-member-limit';
import { staffMembersQuery } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';

export function StaffPage({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const { data: staffMembers } = useSuspenseQuery(staffMembersQuery(venueId));
  const { data: venue } = useSuspenseQuery(venueQuery(venueId));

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
          <StaffTable venueId={venueId} />
        </CardContent>
      </Card>
      {isAtStaffMemberLimit(staffMembers, venue.plan) ? (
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
