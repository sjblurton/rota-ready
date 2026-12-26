import { firstNameOf, type StaffMember } from '@rota-ready/shared';
import { useQuery } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { Dialog } from '@/components/dialog/dialog';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { Button } from '@/shadcn/components/ui/button';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';
import { Field, FieldLabel } from '@/shadcn/components/ui/field';
import { Input } from '@/components/input/input';
import { useCopyStaffLink } from '@/features/staff-links/hooks/copy-staff-link/copy-staff-link';
import { RegenerateStaffLinkDialog } from './regenerate-staff-link-dialog/regenerate-staff-link-dialog';
import { staffLinkQuery, staffLinkUrl } from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';
import { apiErrorMessage } from '@/i18n/api-error-message';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';

interface StaffLinkDialogProps {
  venueId: string;
  staffMember: StaffMember;
}

export function StaffLinkDialog({ venueId, staffMember }: StaffLinkDialogProps) {
  const { t } = useTranslation();
  const id = useId();
  const [open, setOpen] = useState(false);
  const staffLink = useQuery({ ...staffLinkQuery({ venueId, staffMemberId: staffMember.id }), enabled: open });
  const firstName = firstNameOf(staffMember.name);
  const copyStaffLink = useCopyStaffLink();
  const isPhone = usePhoneLayout();

  function renderLink() {
    if (staffLink.isError) {
      return (
        <DialogBody align="start">
          <p role="alert">{apiErrorMessage(t, staffLink.error)}</p>
          <Button variant="outline" size="sm" onClick={() => void staffLink.refetch()}>
            {t('staffLink.tryAgain')}
          </Button>
        </DialogBody>
      );
    }
    if (!staffLink.data) {
      return (
        <DialogBody>
          <p className="text-sm text-muted-foreground">{t('loading.title')}</p>
        </DialogBody>
      );
    }
    const { token } = staffLink.data;
    const url = staffLinkUrl(token);
    return (
      <>
        <DialogBody>
          <Field>
            <FieldLabel htmlFor={`${id}-url`}>{t('staffLink.url')}</FieldLabel>
            <Input id={`${id}-url`} readOnly value={url} onFocus={(event) => event.currentTarget.select()} />
          </Field>
        </DialogBody>
        <DialogFooter>
          <RegenerateStaffLinkDialog venueId={venueId} staffMember={staffMember} />
          <Button onClick={() => void copyStaffLink(token)}>{t('staffLink.copy')}</Button>
        </DialogFooter>
      </>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant={isPhone ? 'default' : 'outline'}
          size={isPhone ? 'default' : 'sm'}
          aria-label={t('staffLink.label', { name: staffMember.name })}
        >
          {t('staffLink.button')}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('staffLink.title', { name: staffMember.name })}</DialogTitle>
          <DialogDescription>{t('staffLink.description', { firstName })}</DialogDescription>
        </DialogHeader>
        {renderLink()}
      </DialogContent>
    </Dialog>
  );
}
