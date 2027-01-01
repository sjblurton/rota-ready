import { SparklesIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/shadcn/components/ui/badge';
import { Card } from '@/components/card/card';
import { CardContent } from '@/components/card-content/card-content';
import { CardDescription } from '@/components/card-description/card-description';
import { CardFooter } from '@/components/card-footer/card-footer';
import { CardHeader } from '@/components/card-header/card-header';
import { CardTitle } from '@/components/card-title/card-title';
import { PlanFeatureList } from '@/features/plans/components/plan-feature-list/plan-feature-list';

export function ProPlanCard() {
  const { t } = useTranslation();
  const features = [
    t('plans.pro.notifications'),
    t('plans.pro.reminders'),
    t('plans.pro.staff'),
    t('plans.pro.texts'),
    t('plans.pro.venues'),
    t('plans.pro.managers'),
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle look="plan">
          <h3 className="text-xl">{t('plans.pro.name')}</h3>
          <Badge variant="secondary">{t('plans.pro.comingSoon')}</Badge>
        </CardTitle>
        <CardDescription>{t('plans.pro.description')}</CardDescription>
      </CardHeader>
      <CardContent layout="fill">
        <PlanFeatureList features={features} />
      </CardContent>
      <CardFooter layout="note">
        <SparklesIcon aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
        <p>{t('plans.pro.aiDrafting')}</p>
      </CardFooter>
    </Card>
  );
}
