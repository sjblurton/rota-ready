import { appIconSvg, type StaffApp } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { FullSizeButton } from '@/components/full-size-button/full-size-button';
import { Card } from '@/components/card/card';
import { CardContent } from '@/components/card-content/card-content';
import { InstallButton } from '../install-button/install-button';

type InstallCardProps = { app: StaffApp; onNotNow: () => void };

export function InstallCard({ app, onNotNow }: InstallCardProps) {
  const { t } = useTranslation();

  return (
    <Card role="region" aria-labelledby="install-card">
      <CardContent layout="close-stack">
        <div className="flex items-center gap-3">
          <img
            src={`data:image/svg+xml,${encodeURIComponent(appIconSvg(app.letters))}`}
            alt=""
            className="size-14 shrink-0 rounded-xl border"
          />
          <div className="flex flex-col gap-1">
            <h2 id="install-card" className="font-semibold">
              {t('staffLink.install.title')}
            </h2>
            <p className="text-muted-foreground">{t('staffLink.install.description', { appName: app.name })}</p>
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <InstallButton look="card" />
          <FullSizeButton type="button" variant="ghost" onClick={onNotNow}>
            {t('staffLink.install.notNow')}
          </FullSizeButton>
        </div>
      </CardContent>
    </Card>
  );
}
