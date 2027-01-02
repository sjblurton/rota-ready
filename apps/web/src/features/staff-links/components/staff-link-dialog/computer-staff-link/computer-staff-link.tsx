import { firstNameOf, type StaffLink, type StaffMember } from '@rota-ready/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { Input } from '@/components/input/input';
import { useCopyStaffLink } from '@/features/staff-links/hooks/copy-staff-link/copy-staff-link';
import { staffLinkUrl } from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';
import { Button } from '@/shadcn/components/ui/button';
import { Field, FieldLabel } from '@/shadcn/components/ui/field';
import { HeldBackAnchor } from '../held-back-anchor/held-back-anchor';
import { RegenerateStaffLinkDialog } from '../regenerate-staff-link-dialog/regenerate-staff-link-dialog';
import { StaffLinkUnloaded } from '../staff-link-unloaded/staff-link-unloaded';
import { WhatsAppButton } from '../whats-app-button/whats-app-button';

interface ComputerStaffLinkProps {
  venueId: string;
  staffMember: StaffMember;
  staffLink: UseQueryResult<StaffLink>;
}

export function ComputerStaffLink({ venueId, staffMember, staffLink }: ComputerStaffLinkProps) {
  const { t } = useTranslation();
  const id = useId();
  const copyStaffLink = useCopyStaffLink();

  function renderLink() {
    if (staffLink.isError || !staffLink.data) {
      return (
        <DialogBody align="start">
          <StaffLinkUnloaded staffLink={staffLink} />
        </DialogBody>
      );
    }
    const { token } = staffLink.data;
    const url = staffLinkUrl(token);
    const isAsking = staffLink.isFetching;
    return (
      <>
        <DialogBody>
          <Field>
            <FieldLabel htmlFor={`${id}-url`}>{t('staffLink.url')}</FieldLabel>
            <div className={isAsking ? 'opacity-50' : ''}>
              <Input id={`${id}-url`} readOnly value={url} onFocus={(event) => event.currentTarget.select()} />
            </div>
          </Field>
          <div className="flex gap-2">
            <Button variant="outline" className="aria-disabled:opacity-50" asChild>
              <HeldBackAnchor isHeldBack={isAsking} href={url} target="_blank" rel="noreferrer">
                {t('staffLink.open')}
              </HeldBackAnchor>
            </Button>
            <WhatsAppButton venueId={venueId} staffMember={staffMember} token={token} isHeldBack={isAsking} />
          </div>
        </DialogBody>
        <DialogFooter>
          <RegenerateStaffLinkDialog venueId={venueId} staffMember={staffMember} />
          <Button
            className="aria-disabled:opacity-50"
            aria-disabled={isAsking}
            onClick={() => !isAsking && void copyStaffLink({ token, name: staffMember.name })}
          >
            {t('staffLink.copy')}
          </Button>
        </DialogFooter>
      </>
    );
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t('staffLink.title', { name: staffMember.name })}</DialogTitle>
        <DialogDescription>
          {t('staffLink.description', { firstName: firstNameOf(staffMember.name) })}
        </DialogDescription>
      </DialogHeader>
      {renderLink()}
    </>
  );
}
