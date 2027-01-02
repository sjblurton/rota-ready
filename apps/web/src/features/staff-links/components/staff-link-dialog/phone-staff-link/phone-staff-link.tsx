import { firstNameOf, type StaffLink, type StaffMember } from '@rota-ready/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { useCopyStaffLink } from '@/features/staff-links/hooks/copy-staff-link/copy-staff-link';
import { staffLinkUrl } from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';
import { Button } from '@/shadcn/components/ui/button';
import { HeldBackAnchor } from '../held-back-anchor/held-back-anchor';
import { RegenerateStaffLinkDialog } from '../regenerate-staff-link-dialog/regenerate-staff-link-dialog';
import { StaffLinkUnloaded } from '../staff-link-unloaded/staff-link-unloaded';
import { WhatsAppButton } from '../whats-app-button/whats-app-button';

interface PhoneStaffLinkProps {
  venueId: string;
  staffMember: StaffMember;
  staffLink: UseQueryResult<StaffLink>;
}

export function PhoneStaffLink({ venueId, staffMember, staffLink }: PhoneStaffLinkProps) {
  const { t } = useTranslation();
  const copyStaffLink = useCopyStaffLink();
  const token = staffLink.isError ? undefined : staffLink.data?.token;
  const isAsking = staffLink.isFetching;

  function renderLink() {
    if (!token) {
      return <StaffLinkUnloaded staffLink={staffLink} />;
    }
    const url = staffLinkUrl(token);
    return (
      <>
        <p
          className={`rounded-lg bg-muted p-3 wrap-anywhere select-all ${isAsking ? 'text-muted-foreground opacity-50' : ''}`}
        >
          {url}
        </p>
        <div className="flex flex-col gap-2.5 [&>*]:h-11 [&>*]:text-base [&>*]:font-semibold">
          <Button variant="outline" className="aria-disabled:opacity-50" asChild>
            <HeldBackAnchor isHeldBack={isAsking} href={url} target="_blank" rel="noreferrer">
              {t('staffLink.open')}
            </HeldBackAnchor>
          </Button>
          <WhatsAppButton venueId={venueId} staffMember={staffMember} token={token} isHeldBack={isAsking} />
          <RegenerateStaffLinkDialog venueId={venueId} staffMember={staffMember} />
        </div>
      </>
    );
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t('staffLink.heading')}</DialogTitle>
      </DialogHeader>
      <DialogBody>
        <div className="[&>p]:text-base [&>p]:text-foreground">
          <DialogDescription>
            {t('staffLink.description', { firstName: firstNameOf(staffMember.name) })}
          </DialogDescription>
        </div>
        {renderLink()}
      </DialogBody>
      {token && (
        <DialogFooter>
          <Button
            className="aria-disabled:opacity-50"
            aria-disabled={isAsking}
            onClick={() => !isAsking && void copyStaffLink({ token, name: staffMember.name })}
          >
            {t('staffLink.copy')}
          </Button>
        </DialogFooter>
      )}
    </>
  );
}
