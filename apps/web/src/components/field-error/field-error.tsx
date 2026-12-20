import type { ValidationMessageKey } from '@rota-ready/shared';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { FieldError as ShadcnFieldError } from '@/shadcn/components/ui/field';

type FieldErrorProps = {
  id?: string;
  errors?: ({ message?: string | undefined } | undefined)[];
  children?: ReactNode;
};

function isMessageKey(message: string | undefined): message is ValidationMessageKey {
  return Boolean(message);
}

export function FieldError({ id, errors = [], children }: FieldErrorProps) {
  const { t } = useTranslation();
  const messages = errors.map((error) => error?.message).filter(isMessageKey);

  return (
    <ShadcnFieldError id={id} errors={messages.map((message) => ({ message: t(message) }))}>
      {children}
    </ShadcnFieldError>
  );
}
