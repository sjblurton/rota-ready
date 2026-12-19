import { HelpLink } from '@/features/help/components/help-link/help-link';
import type { HelpTaskSlug } from '@/features/help/utils/help-tasks/help-tasks';

export function PageHelpLink({ task }: { task: HelpTaskSlug }) {
  return (
    <div className="flex justify-end sm:absolute sm:top-0 sm:right-0 sm:h-8 sm:items-center">
      <HelpLink task={task} />
    </div>
  );
}
