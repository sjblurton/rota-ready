import { feature, type Feature } from '@rota-ready/shared';
import type { ParseKeys } from 'i18next';

type HelpTaskDefinition = {
  slug: string;
  titleKey: ParseKeys;
  oldSection: string | undefined;
};

export const helpTasks = [
  {
    slug: 'set-up-your-venue',
    titleKey: 'help.setUpYourVenue.title',
    oldSection: 'venue',
  },
  {
    slug: 'add-your-staff',
    titleKey: 'help.addYourStaff.title',
    oldSection: 'staff',
  },
  {
    slug: 'build-a-week',
    titleKey: 'help.buildAWeek.title',
    oldSection: 'week',
  },
  {
    slug: 'copy-last-week',
    titleKey: 'help.copyLastWeek.title',
    oldSection: 'week',
  },
  {
    slug: 'publish-and-send-staff-links',
    titleKey: 'help.publishAndSendStaffLinks.title',
    oldSection: 'publish',
  },
  {
    slug: 'see-whos-confirmed',
    titleKey: 'help.seeWhosConfirmed.title',
    oldSection: 'responses',
  },
  {
    slug: 'change-a-published-week',
    titleKey: 'help.changeAPublishedWeek.title',
    oldSection: 'changes',
  },
  {
    slug: 'draft-a-week-with-ai',
    titleKey: 'help.draftAWeekWithAi.title',
    oldSection: undefined,
  },
] as const satisfies readonly HelpTaskDefinition[];

export type HelpTask = (typeof helpTasks)[number];
export type HelpTaskSlug = HelpTask['slug'];

export function helpTaskBySlug(slug: string): HelpTask | undefined {
  return helpTasks.find((task) => task.slug === slug);
}

const paidExtras: Partial<Record<HelpTaskSlug, Feature>> = {
  'draft-a-week-with-ai': feature.draft_rota,
};

export function paidExtraOf(slug: HelpTaskSlug): Feature | undefined {
  return paidExtras[slug];
}
