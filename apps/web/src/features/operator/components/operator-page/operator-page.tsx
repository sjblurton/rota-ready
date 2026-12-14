import { DATA_RETENTION_DAYS } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { ErrorsSection } from './errors-section/errors-section';
import { Card, CardContent, CardHeader, CardTitle } from '@/shadcn/components/ui/card';

const sections = ['errors', 'usage', 'venues'] as const;

export function OperatorPage() {
  const { t } = useTranslation();

  return (
    <main className="mx-auto flex max-w-app flex-col gap-6 p-6 sm:p-10">
      <h1 className="text-2xl font-semibold">{t('operator.title')}</h1>
      {sections.map((section) => (
        <Card key={section}>
          <CardHeader>
            <CardTitle>
              <h2>{t(`operator.${section}.title`)}</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {section === 'errors' ? (
              <ErrorsSection />
            ) : (
              <p className="text-sm text-muted-foreground">{t('operator.empty')}</p>
            )}
          </CardContent>
        </Card>
      ))}
      <footer className="text-sm text-muted-foreground">
        {t('operator.retention', { days: DATA_RETENTION_DAYS })}
      </footer>
    </main>
  );
}
