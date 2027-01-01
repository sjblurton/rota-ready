import { planAllows } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { UpgradeToProDialog } from '@/features/plans/components/upgrade-to-pro-dialog/upgrade-to-pro-dialog';
import { Card } from '@/components/card/card';
import { CardContent } from '@/components/card-content/card-content';
import { CardHeader } from '@/components/card-header/card-header';
import { CardTitle } from '@/components/card-title/card-title';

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
      <CardContent layout="muted-stack">
        <p>{t('help.plans.free', freePlanValues)}</p>
        <p>{t('help.plans.pro')}</p>
        <div>
          <UpgradeToProDialog loggedIn={loggedIn} />
        </div>
      </CardContent>
    </Card>
  );
}
