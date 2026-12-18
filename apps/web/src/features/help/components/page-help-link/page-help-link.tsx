import { HelpLink } from '@/features/help/components/help-link/help-link';
import type { HelpTaskSlug } from '@/features/help/utils/help-tasks/help-tasks';

export function PageHelpLink({ task }: { task: HelpTaskSlug }) {
  return (
    <div className="absolute top-0 right-0 flex h-8 items-center">
      <HelpLink task={task} />
    </div>
  );
}
