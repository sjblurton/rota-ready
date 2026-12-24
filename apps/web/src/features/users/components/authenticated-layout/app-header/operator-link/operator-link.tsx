import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { useIsOperator } from '@/features/operator/hooks/use-is-operator/use-is-operator';
import { Button } from '@/shadcn/components/ui/button';

export function OperatorLink() {
  const { t } = useTranslation();
  const isOperator = useIsOperator();

  if (!isOperator) {
    return null;
  }

  return (
    <Button asChild variant="ghost" size="sm">
      <Link to="/operator">{t('operator.link')}</Link>
    </Button>
  );
}
