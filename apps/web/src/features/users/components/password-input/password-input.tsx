import { useState } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/input/input';
import { Button } from '@/shadcn/components/ui/button';

type PasswordInputProps = {
  field: UseFormRegisterReturn<'password'>;
  purpose: 'sign-in' | 'new-password';
  invalid: boolean;
};

const autoCompletes = { 'sign-in': 'current-password', 'new-password': 'new-password' } as const;

export function PasswordInput({ field, purpose, invalid }: PasswordInputProps) {
  const { t } = useTranslation();
  const [isShown, setIsShown] = useState(false);

  return (
    <div className="flex gap-2">
      <Input
        id="password"
        type={isShown ? 'text' : 'password'}
        autoComplete={autoCompletes[purpose]}
        autoCapitalize="none"
        spellCheck={false}
        aria-invalid={invalid}
        aria-describedby="password-error"
        {...field}
      />
      <Button
        type="button"
        variant="outline"
        className="max-lg:h-12"
        aria-controls="password"
        onClick={() => setIsShown((wasShown) => !wasShown)}
      >
        {isShown ? t('auth.hidePassword') : t('auth.showPassword')}
        <span className="sr-only">{t('auth.showPasswordOf')}</span>
      </Button>
    </div>
  );
}
