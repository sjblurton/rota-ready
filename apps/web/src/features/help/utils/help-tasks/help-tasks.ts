import { feature, type Feature } from '@rota-ready/shared';
import type { ParseKeys } from 'i18next';

type HelpTaskDefinition = {
  slug: string;
  titleKey: ParseKeys;
};

export const helpTasks = [
  {
    slug: 'set-up-your-venue',
    titleKey: 'help.setUpYourVenue.title',
  },
  {
    slug: 'add-your-staff',
    titleKey: 'help.addYourStaff.title',
  },
  {
    slug: 'build-a-week',
    titleKey: 'help.buildAWeek.title',
  },
  {
    slug: 'copy-last-week',
    titleKey: 'help.copyLastWeek.title',
  },
  {
    slug: 'publish-and-send-staff-links',
    titleKey: 'help.publishAndSendStaffLinks.title',
  },
  {
    slug: 'see-whos-confirmed',
    titleKey: 'help.seeWhosConfirmed.title',
  },
  {
    slug: 'change-a-published-week',
    titleKey: 'help.changeAPublishedWeek.title',
  },
  {
    slug: 'draft-a-week-with-ai',
    titleKey: 'help.draftAWeekWithAi.title',
  },
  {
    slug: 'put-your-shifts-on-your-phone',
    titleKey: 'help.putYourShiftsOnYourPhone.title',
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
