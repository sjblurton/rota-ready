import { feature, planIncludes, type StaffMember } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { HoldOpen } from '@/components/hold-open/hold-open';
import { useHoldOpen } from '@/lib/hold-open/hold-open';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/shadcn/components/ui/accordion';
import { Button } from '@/shadcn/components/ui/button';
import { StaffMemberDetailsForm } from '@/features/staff-members/components/staff-page/staff-member-details-form/staff-member-details-form';
import { StaffMemberHoursForm } from '@/features/staff-members/components/staff-page/staff-member-hours-form/staff-member-hours-form';
import { StaffMemberHoursSummary } from '../staff-member-hours-summary/staff-member-hours-summary';
import { StaffMemberNoteForm } from '@/features/staff-members/components/staff-page/staff-member-note-form/staff-member-note-form';
import { StaffMemberRoleBadges } from '../staff-member-role-badges/staff-member-role-badges';
import { StaffMemberRolesForm } from '@/features/staff-members/components/staff-page/staff-member-roles-form/staff-member-roles-form';
import { UnavailableDatesEditor } from '@/features/unavailable-dates/components/unavailable-dates-editor/unavailable-dates-editor';
import { UnavailableDatesSummary } from '@/features/unavailable-dates/components/unavailable-dates-summary/unavailable-dates-summary';
import {
  staffMemberSection,
  type StaffMemberSection,
} from '@/features/staff-members/components/staff-page/staff-member-section/staff-member-section';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';
import { UnavailableEveryWeekEditor } from '@/features/unavailable-every-week/components/unavailable-every-week-editor/unavailable-every-week-editor';

const triggerClassName = 'items-center gap-4 rounded-none px-4 py-3 hover:bg-muted/50 hover:no-underline';
const contentClassName = 'h-auto border-t px-4 pt-4 pb-4';

interface StaffMemberSectionsProps {
  venueId: string;
  staffMember: StaffMember;
  openFirst: StaffMemberSection;
  onClose: () => void;
}

function isSection(value: string): value is StaffMemberSection {
  return Object.values<string>(staffMemberSection).includes(value);
}

export function StaffMemberSections({ venueId, staffMember, openFirst, onClose }: StaffMemberSectionsProps) {
  const { t } = useTranslation();
  const { data: venue } = useSuspenseQuery(venueQuery(venueId));
  const canDraftWithAi = planIncludes(venue.plan, feature.draft_rota);
  const [open, setOpen] = useState<StaffMemberSection | ''>(openFirst);
  const detailsTrigger = useRef<HTMLButtonElement>(null);
  const rolesTrigger = useRef<HTMLButtonElement>(null);
  const hoursTrigger = useRef<HTMLButtonElement>(null);
  const noteTrigger = useRef<HTMLButtonElement>(null);
  const { isHeld, countHolds } = useHoldOpen();

  function collapseTo(trigger: HTMLButtonElement | null) {
    setOpen('');
    trigger?.focus();
  }

  return (
    <section aria-label={staffMember.name} className="flex flex-col gap-2 py-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-semibold">{staffMember.name}</h3>
        <Button
          variant="ghost"
          size="sm"
          aria-label={t('staff.sections.closeLabel', { name: staffMember.name })}
          disabled={isHeld}
          onClick={onClose}
        >
          {t('staff.sections.close')}
        </Button>
      </div>
      <HoldOpen isHeld={isHeld} countHolds={countHolds}>
        <Accordion
          type="single"
          collapsible
          value={open}
          onValueChange={(value) => {
            if (!isHeld) {
              setOpen(isSection(value) ? value : '');
            }
          }}
          className="rounded-md border"
        >
          <AccordionItem value={staffMemberSection.details}>
            <AccordionTrigger ref={detailsTrigger} className={triggerClassName}>
              <span className="w-24 shrink-0 font-semibold">{t('staff.sections.details')}</span>
              <span className="min-w-0 flex-1 truncate font-normal text-muted-foreground">
                {staffMember.email && staffMember.phone
                  ? t('staff.sections.contactWithPhone', { email: staffMember.email, phone: staffMember.phone })
                  : (staffMember.email ?? staffMember.phone)}
              </span>
            </AccordionTrigger>
            <AccordionContent className={contentClassName}>
              <StaffMemberDetailsForm
                venueId={venueId}
                staffMember={staffMember}
                layout="accordion"
                onDone={() => collapseTo(detailsTrigger.current)}
              />
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value={staffMemberSection.roles}>
            <AccordionTrigger ref={rolesTrigger} className={triggerClassName}>
              <span className="w-24 shrink-0 font-semibold">{t('staff.sections.roles')}</span>
              <span className="min-w-0 flex-1 font-normal">
                <StaffMemberRoleBadges venueId={venueId} staffMember={staffMember} />
              </span>
            </AccordionTrigger>
            <AccordionContent className={contentClassName}>
              <StaffMemberRolesForm
                venueId={venueId}
                staffMember={staffMember}
                layout="accordion"
                onDone={() => collapseTo(rolesTrigger.current)}
              />
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value={staffMemberSection.hours}>
            <AccordionTrigger ref={hoursTrigger} className={triggerClassName}>
              <span className="w-24 shrink-0 font-semibold">{t('staff.sections.hours')}</span>
              <span className="min-w-0 flex-1 truncate font-normal">
                <StaffMemberHoursSummary staffMember={staffMember} />
              </span>
            </AccordionTrigger>
            <AccordionContent className={contentClassName}>
              <StaffMemberHoursForm
                venueId={venueId}
                staffMember={staffMember}
                draftsWithAi={canDraftWithAi}
                layout="accordion"
                onDone={() => collapseTo(hoursTrigger.current)}
              />
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value={staffMemberSection.note}>
            <AccordionTrigger ref={noteTrigger} className={triggerClassName}>
              <span className="w-24 shrink-0 font-semibold">{t('staff.sections.note')}</span>
              <span className="line-clamp-2 min-w-0 flex-1 font-normal wrap-anywhere text-muted-foreground">
                {staffMember.note ?? t('staff.note.none')}
              </span>
            </AccordionTrigger>
            <AccordionContent className={contentClassName}>
              <StaffMemberNoteForm
                venueId={venueId}
                staffMember={staffMember}
                draftsWithAi={canDraftWithAi}
                layout="accordion"
                onDone={() => collapseTo(noteTrigger.current)}
              />
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value={staffMemberSection.unavailable}>
            <AccordionTrigger className={triggerClassName}>
              <span className="w-24 shrink-0 font-semibold">{t('unavailableDates.heading')}</span>
              <span className="min-w-0 flex-1 truncate font-normal">
                <UnavailableDatesSummary venueId={venueId} staffMember={staffMember} />
              </span>
            </AccordionTrigger>
            <AccordionContent className={contentClassName}>
              <div className="flex flex-col gap-8">
                <UnavailableDatesEditor venueId={venueId} staffMember={staffMember} />
                <UnavailableEveryWeekEditor venueId={venueId} staffMember={staffMember} />
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </HoldOpen>
    </section>
  );
}
