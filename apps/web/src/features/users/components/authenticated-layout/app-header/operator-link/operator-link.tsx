import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { operatorQuery } from '@/features/operator/queries/operator-query/operator-query';
import { Button } from '@/shadcn/components/ui/button';

export function OperatorLink() {
  const { t } = useTranslation();
  const { isSuccess } = useQuery({ ...operatorQuery, retry: false });

  if (!isSuccess) {
    return null;
  }

  return (
    <Button asChild variant="ghost" size="sm">
      <Link to="/operator">{t('operator.link')}</Link>
    </Button>
  );
}
