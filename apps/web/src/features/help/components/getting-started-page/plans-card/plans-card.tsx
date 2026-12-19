import { planAllows } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { UpgradeToProDialog } from '@/features/plans/components/upgrade-to-pro-dialog/upgrade-to-pro-dialog';
import { Card, CardContent, CardHeader, CardTitle } from '@/shadcn/components/ui/card';

const freePlanValues = { staffMemberLimit: planAllows.free.staffMemberLimit };

export function PlansCard({ loggedIn }: { loggedIn: boolean }) {
  const { t } = useTranslation();

  return (
    <Card size="sm" role="region" aria-labelledby="help-plans">
      <CardHeader>
        <CardTitle>
          <h2 id="help-plans" className="text-base">
            {t('help.plans.title')}
          </h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm text-muted-foreground">
        <p>{t('help.plans.free', freePlanValues)}</p>
        <p>{t('help.plans.pro')}</p>
        <div>
          <UpgradeToProDialog loggedIn={loggedIn} />
        </div>
      </CardContent>
    </Card>
  );
}
