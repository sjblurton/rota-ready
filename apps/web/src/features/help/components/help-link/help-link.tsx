import { Link } from '@tanstack/react-router';
import { CircleHelp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { helpTaskBySlug, type HelpTaskSlug } from '@/features/help/utils/help-tasks/help-tasks';
import { Button } from '@/shadcn/components/ui/button';

export function HelpLink({ task }: { task: HelpTaskSlug }) {
  const { t } = useTranslation();
  const helpTask = helpTaskBySlug(task);
  if (!helpTask) {
    return null;
  }

  return (
    <Button asChild variant="link" size="sm" className="h-auto w-fit p-0 text-xs text-muted-foreground">
      <Link
        to="/help/$task"
        params={{ task }}
        target="_blank"
        rel="noopener"
        aria-label={t('help.howDoesThisWorkTask', { task: t(helpTask.titleKey) })}
      >
        <CircleHelp aria-hidden />
        {t('help.howDoesThisWork')}
      </Link>
    </Button>
  );
}
