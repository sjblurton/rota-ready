import { useTranslation } from 'react-i18next';
import { feature, planAllows, planIncludes } from '@rota-ready/shared';
import { useQuery } from '@tanstack/react-query';
import { myVenuesQuery } from '@/features/venues/queries/venue-queries/venue-queries';
import { HelpTaskSteps } from '../help-task-steps/help-task-steps';

export function AddYourStaffPage({ loggedIn }: { loggedIn: boolean }) {
  const { t } = useTranslation();
  const { data: venues } = useQuery({ ...myVenuesQuery, enabled: loggedIn });
  const canDraftWithAi = !!venues?.some((venue) => planIncludes(venue.plan, feature.draft_rota));

  const tips = [
    t('help.addYourStaff.tips.unavailable'),
    t('help.addYourStaff.tips.archive', { staffMemberLimit: planAllows.free.staffMemberLimit }),
  ];

  return (
    <HelpTaskSteps
      task="add-your-staff"
      steps={[
        t('help.addYourStaff.steps.add'),
        t('help.addYourStaff.steps.roles'),
        t('help.addYourStaff.steps.hours'),
        t(canDraftWithAi ? 'help.addYourStaff.steps.note' : 'help.addYourStaff.steps.noteWithoutAi'),
        t('help.addYourStaff.steps.unavailable'),
      ]}
      tips={tips}
      phone={{
        steps: [
          t('help.addYourStaff.phone.steps.add'),
          t('help.addYourStaff.phone.steps.roles'),
          t('help.addYourStaff.phone.steps.hours'),
          t(canDraftWithAi ? 'help.addYourStaff.phone.steps.note' : 'help.addYourStaff.phone.steps.noteWithoutAi'),
          t('help.addYourStaff.phone.steps.unavailable'),
        ],
        tips,
      }}
    />
  );
}
