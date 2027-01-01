import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { PaidExtraBadge } from '@/features/help/components/paid-extra-badge/paid-extra-badge';
import { helpTasks, paidExtraOf } from '@/features/help/utils/help-tasks/help-tasks';
import { Card } from '@/components/card/card';
import { CardHeader } from '@/components/card-header/card-header';
import { CardTitle } from '@/components/card-title/card-title';

export function HelpTaskCards({ loggedIn }: { loggedIn: boolean }) {
  const { t } = useTranslation();

  return (
    <section aria-labelledby="help-tasks" className="flex flex-col gap-4">
      <h2 id="help-tasks" className="text-xl font-semibold">
        {t('help.tasksHeading')}
      </h2>
      <ol className="grid gap-3 [counter-reset:task] sm:grid-cols-2">
        {helpTasks.map((task) => {
          const paidExtra = paidExtraOf(task.slug);
          return (
            <li key={task.slug} className="[counter-increment:task]">
              <Link
                to="/help/$task"
                params={{ task: task.slug }}
                className="block rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <Card size="sm" look="link">
                  <CardHeader>
                    <CardTitle look="task">
                      <span aria-hidden className="text-muted-foreground tabular-nums before:content-[counter(task)]" />
                      {t(task.titleKey)}
                      {paidExtra && <PaidExtraBadge loggedIn={loggedIn} feature={paidExtra} />}
                    </CardTitle>
                  </CardHeader>
                </Card>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
