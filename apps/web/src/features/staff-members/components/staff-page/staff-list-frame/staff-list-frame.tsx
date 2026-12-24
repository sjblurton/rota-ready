import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/shadcn/components/ui/card';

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
