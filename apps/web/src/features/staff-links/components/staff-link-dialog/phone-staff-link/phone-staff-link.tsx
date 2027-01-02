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
  const held = staffLink.isError ? undefined : staffLink.data?.token;
  const token = staffLink.isFetching ? undefined : held;

  function renderLink() {
    if (!held) {
      return <StaffLinkUnloaded staffLink={staffLink} />;
    }
    const url = token && staffLinkUrl(token);
    return (
      <>
        <p className="min-h-24 rounded-lg bg-muted p-3 wrap-anywhere">
          {url ? (
            <span className="select-all">{url}</span>
          ) : (
            <span className="text-muted-foreground">{t('staffLink.asking')}</span>
          )}
        </p>
        <div className="flex flex-col gap-2.5 [&>*]:h-11 [&>*]:text-base [&>*]:font-semibold">
          <Button variant="outline" className="aria-disabled:opacity-50" asChild>
            <HeldBackAnchor href={url} target="_blank" rel="noreferrer">
              {t('staffLink.open')}
            </HeldBackAnchor>
          </Button>
          <WhatsAppButton venueId={venueId} staffMember={staffMember} token={token} />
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
      {held && (
        <DialogFooter>
          <Button
            className="aria-disabled:opacity-50"
            aria-disabled={!token}
            onClick={() => token && void copyStaffLink({ token, name: staffMember.name })}
          >
            {t('staffLink.copy')}
          </Button>
        </DialogFooter>
      )}
    </>
  );
}
