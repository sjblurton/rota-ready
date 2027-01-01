import { useTranslation } from 'react-i18next';
import { BOLD_MARK } from './bolded-text';
import { helpOverviewUrl, helpScreenshotUrl } from './help-screenshot';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import type { HelpTaskSlug } from '@/features/help/utils/help-tasks/help-tasks';
import { cn } from '@/shadcn/lib/utils';

const pictureWidths = { computer: 'w-full', phone: 'mx-auto w-full max-w-sm' } as const;

type HelpTaskVersion = { steps: string[]; tips: string[] };

type HelpTaskLayouts = { phone: HelpTaskVersion; takenOn?: never } | { takenOn: 'phone'; phone?: never };

export type UseHelpTaskStepsArguments = HelpTaskVersion & HelpTaskLayouts & { task: HelpTaskSlug };

function withoutBoldMarks(step: string) {
  return step.replaceAll(BOLD_MARK, '');
}

export function useHelpTaskSteps({ task, steps, tips, takenOn, phone }: UseHelpTaskStepsArguments) {
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();
  const phoneVersion = isPhone ? phone : undefined;
  const version = phoneVersion ?? { steps, tips };
  const layout = phoneVersion ? 'phone' : 'computer';
  const pictureSize = phoneVersion ? 'phone' : (takenOn ?? 'computer');
  const overviewUrl = helpOverviewUrl({ task, layout });
  const numberedSteps = version.steps.map((step, index) => `${index + 1}. ${withoutBoldMarks(step)}`).join(' ');

  return {
    overview: overviewUrl ? { url: overviewUrl, alt: t('help.overviewAlt', { steps: numberedSteps }) } : undefined,
    steps: version.steps.map((step, index) => ({
      text: step,
      screenshotUrl: helpScreenshotUrl(index + 1, { task, layout }),
      screenshotAlt: withoutBoldMarks(step),
    })),
    tips: version.tips,
    pictureClassName: cn('rounded-lg border', pictureWidths[pictureSize]),
  };
}
