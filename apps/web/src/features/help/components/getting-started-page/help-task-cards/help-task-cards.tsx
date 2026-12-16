import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { helpTasks } from '@/features/help/utils/help-tasks/help-tasks';
import { Card, CardHeader, CardTitle } from '@/shadcn/components/ui/card';

export function HelpTaskCards() {
  const { t } = useTranslation();

  return (
    <section aria-labelledby="help-tasks" className="flex flex-col gap-4">
      <h2 id="help-tasks" className="text-xl font-semibold">
        {t('help.tasksHeading')}
      </h2>
      <ol className="grid gap-3 [counter-reset:task] sm:grid-cols-2">
        {helpTasks.map((task) => (
          <li key={task.slug} className="[counter-increment:task]">
            <Link
              to="/help/$task"
              params={{ task: task.slug }}
              className="block rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <Card size="sm" className="h-full transition-colors hover:bg-muted/60">
                <CardHeader>
                  <CardTitle className="flex items-center gap-3 text-base">
                    <span aria-hidden className="text-muted-foreground tabular-nums before:content-[counter(task)]" />
                    {t(task.titleKey)}
                  </CardTitle>
                </CardHeader>
              </Card>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
