import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { Card } from '@/components/card/card';
import { CardContent } from '@/components/card-content/card-content';
import { CardHeader } from '@/components/card-header/card-header';
import { CardTitle } from '@/components/card-title/card-title';

export function StaffListFrame({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();

  if (isPhone) {
    return children;
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t('staff.title')}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
