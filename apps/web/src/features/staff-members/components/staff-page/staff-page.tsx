import { planAllows } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AddStaffMemberForm } from '@/features/staff-members/components/add-staff-member-form/add-staff-member-form';
import { StaffMemberLimitCard } from '@/features/staff-members/components/staff-member-limit-card/staff-member-limit-card';
import { StaffTable } from '@/features/staff-members/components/staff-table/staff-table';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { staffMembersQuery } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';

export function StaffPage({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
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
