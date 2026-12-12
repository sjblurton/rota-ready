import {
  apiErrorCode,
  emailStatusSchema,
  firstNameOf,
  formatDate,
  formatPreviousShiftTimes,
  formatLocalDate,
  formatShownShiftTimes,
  addDays,
  notifiedBy,
  planAllows,
  shiftTimesIssue,
  shiftTimesOneWeekLater,
  shiftUpdateKind,
  closedDayOn,
  dailyRestBreaches,
  otherShiftComes,
  restRule,
  weeklyRestBreach,
  maximumHoursBreach,
  minutesWorked,
  zonedTimeToUtc,
  untilCloseEndsAt,
  weekDays,
  weekStartOf,
  type DailyRestBreach,
  type MaximumHoursWarning,
  type EmailStatus,
  type NewRotaRow,
  type DepartmentClose,
} from '@rota-ready/shared';
import type { Logger } from 'pino';
import {
  RotaStatus,
  type Prisma,
  type Rota,
  type StaffMember,
  type Venue,
} from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db, DbClient } from '#src/lib/db.js';
import type { EmailSender } from '#src/lib/email-sender.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { t } from '#src/i18n/i18n.js';
import { createStaffMemberService } from '#src/features/staff-members/staff-member-service.js';
import { findDepartmentClose } from '#src/features/opening-hours/opening-hours-data.js';
import type { BankHolidayService } from '#src/features/bank-holidays/bank-holiday-service.js';
import {
  addRotaRows,
  deleteRotaRow,
  findActiveStaffMembersOnRota,
  findOrStartRota,
  findRowsOfRota,
  findRowsOfWeek,
  findRota,
  findRotaOfWeek,
  findRotasOfWeek,
  findStaffMembers,
  hasRotaRow,
  lockRotaUntilCommit,
  publishDraftRota,
  type RotaDepartment,
} from './rota-data.js';
import { findActiveDepartments } from '#src/features/departments/department-data.js';
import {
  createShifts,
  findLiveShiftsOfActiveStaffInWeek,
  findLiveShiftsOfStaffBetween,
  findLiveShiftsOfStaffInWeek,
  findLiveShiftsOfStaffMemberOnRota,
  findShiftsOfRota,
  hasLiveShifts,
  type NotifiedShiftTimes,
  type ShiftTimes,
  type ShiftToCopy,
  type ShiftWithDepartment,
} from './shift-data.js';
import { deleteShift, isUntilCloseWithNoCloseTime } from './shift-service.js';
import {
  findLiveAndNotifiedShiftsOfRota,
  findNotifiedShiftsOfRota,
  markShiftsOfRotaNotified,
  writeSentUpdate,
} from './shift-notification-data.js';
import { notificationOf, sentUpdateOf, type SentUpdate } from './shift-notification.js';
import {
  addStaffMemberRole,
  lockActiveStaffMemberUntilCommit,
  lockActiveStaffMembersUntilCommit,
} from '#src/features/staff-members/staff-member-data.js';
import { findActiveRole } from '#src/features/roles/role-data.js';

const NEIGHBOURING_DAYS = 2;

export type RestWarning =
  | {
      rule: typeof restRule.daily_rest;
      shiftId: string;
      restMinutes: number;
      otherShiftComes: keyof typeof otherShiftComes;
      otherShift: ShiftWithDepartment;
    }
  | { rule: typeof restRule.weekly_rest; staffMemberId: string; longestRestMinutes: number };

function dailyRestWarningOn(rota: Rota, { before, after, restMinutes }: DailyRestBreach<ShiftWithDepartment>): RestWarning[] {
  const daily = { rule: restRule.daily_rest, restMinutes };
  if (after.rotaId === rota.id) {
    return [{ ...daily, shiftId: after.id, otherShiftComes: otherShiftComes.before, otherShift: before }];
  }
  if (before.rotaId === rota.id) {
    return [{ ...daily, shiftId: before.id, otherShiftComes: otherShiftComes.after, otherShift: after }];
  }
  return [];
}

async function findRestWarnings(
  db: DbClient,
  rota: Rota,
  weekStart: string,
  staffMemberIds: string[],
  timeZone: string,
): Promise<RestWarning[]> {
  const shifts = await findLiveShiftsOfStaffBetween(
    db,
    staffMemberIds,
    zonedTimeToUtc(addDays(weekStart, -NEIGHBOURING_DAYS), '00:00', timeZone),
    zonedTimeToUtc(addDays(weekStart, 7 + NEIGHBOURING_DAYS), '00:00', timeZone),
  );
  const perStaffMember = staffMemberIds.map((staffMemberId) => ({
    staffMemberId,
    shifts: shifts.filter((shift) => shift.staffMemberId === staffMemberId),
  }));
  const daily = perStaffMember
    .flatMap(({ shifts: ofStaffMember }) => dailyRestBreaches(ofStaffMember))
    .flatMap((breach) => dailyRestWarningOn(rota, breach));
  const weekly = perStaffMember.flatMap(({ staffMemberId, shifts: ofStaffMember }): RestWarning[] => {
    const breach = weeklyRestBreach(weekStart, ofStaffMember, timeZone);
    return breach ? [{ rule: restRule.weekly_rest, staffMemberId, ...breach }] : [];
  });
  return [...daily, ...weekly];
}

function minutesInOtherDepartments(rota: Rota, shifts: ShiftWithDepartment[]) {
  const others = shifts.filter(({ departmentId }) => departmentId !== rota.departmentId);
  return [...new Set(others.map(({ department }) => department.name))].map((department) => ({
    department,
    minutes: minutesWorked(others.filter((shift) => shift.department.name === department)),
  }));
}

async function findMaximumHoursWarnings(
  db: DbClient,
  rota: Rota,
  weekStart: string,
  staffMemberIds: string[],
): Promise<MaximumHoursWarning[]> {
  const [staff, shifts] = await Promise.all([
    findStaffMembers(db, staffMemberIds),
    findLiveShiftsOfStaffInWeek(db, staffMemberIds, weekStart),
  ]);
  return staff.flatMap(({ id, maximumMinutes }) => {
    const ofStaffMember = shifts.filter(({ staffMemberId }) => staffMemberId === id);
    const breach = maximumHoursBreach(maximumMinutes, ofStaffMember);
    return breach ? [{ staffMemberId: id, ...breach, otherDepartments: minutesInOtherDepartments(rota, ofStaffMember) }] : [];
  });
}

export interface RotaServiceDependencies {
  db: Db;
  clock: Clock;
  staffLinkKey: Buffer;
  emailSender: EmailSender;
  webUrl: string;
  logger: Logger;
  bankHolidays: BankHolidayService;
}

export interface StaffLinkEmailResult {
  staffMember: StaffMember;
  status: EmailStatus;
}

interface Email {
  subject: string;
  text: string;
}

export interface StaffMemberToNotify {
  staffMember: StaffMember;
  staffLinkToken: string;
}

export interface StaffMemberToUpdate extends StaffMemberToNotify {
  updates: ShiftUpdate[];
}

export type NotifyResult<StaffMemberToTell> =
  | { notifiedBy: typeof notifiedBy.owner; staffMembers: StaffMemberToTell[] }
  | { notifiedBy: typeof notifiedBy.rota_ready; emails: StaffLinkEmailResult[] };

export type ShiftUpdate =
  | {
      kind: typeof shiftUpdateKind.added | typeof shiftUpdateKind.removed;
      staffMemberId: string;
      times: NotifiedShiftTimes;
    }
  | {
      kind: typeof shiftUpdateKind.changed;
      staffMemberId: string;
      times: NotifiedShiftTimes;
      previous: NotifiedShiftTimes;
    };

function updatesOf({ nowNotified, notifiedBefore, removal }: SentUpdate): ShiftUpdate[] {
  const { added, changed, removed } = shiftUpdateKind;
  const toldRemoved = removal ? [{ kind: removed, staffMemberId: removal.staffMemberId, times: removal }] : [];
  if (!nowNotified) return toldRemoved;
  const { staffMemberId } = nowNotified;
  if (notifiedBefore?.staffMemberId === staffMemberId) {
    return [{ kind: changed, staffMemberId, times: nowNotified, previous: notifiedBefore }];
  }
  return [...toldRemoved, { kind: added, staffMemberId, times: nowNotified }];
}

function formatUntilClose(start: string) {
  return t('shiftTimes.untilClose', { start });
}

function describeUpdate(update: ShiftUpdate, timeZone: string) {
  const day = formatDate(update.times.startsAt, { timeZone });
  const times = formatShownShiftTimes(update.times, { timeZone, formatUntilClose });
  if (update.kind !== shiftUpdateKind.changed) {
    return t(`shiftUpdatesEmail.${update.kind}`, { day, times });
  }
  const previousTimes = formatPreviousShiftTimes(update.previous, update.times.startsAt, {
    timeZone,
    formatUntilClose,
  });
  return t('shiftUpdatesEmail.changed', { day, times, previousTimes });
}

function updatesFor(staffMember: StaffMember, updates: ShiftUpdate[]) {
  return updates
    .filter(({ staffMemberId }) => staffMemberId === staffMember.id)
    .sort((a, b) => a.times.startsAt.getTime() - b.times.startsAt.getTime());
}

type ShiftCopy = ShiftTimes & {
  untilClose: boolean;
  roleId: string;
  notes: string | null;
  venueId: string;
  rotaId: string;
  departmentId: string;
};

async function refuseUnlessEmptyDraft(tx: Prisma.TransactionClient, rotaId: string) {
  if ((await findRota(tx, rotaId)).status !== RotaStatus.draft) {
    return refuse(apiErrorCode.rota_already_published);
  }
  if (await hasLiveShifts(tx, rotaId)) return refuse(apiErrorCode.rota_has_shifts);
  return null;
}

function closedDatesIn(weekStart: string, departmentClose: DepartmentClose): string[] {
  return weekDays(weekStart).filter((day) => closedDayOn(day, departmentClose) !== null);
}

function copyOneWeekLater(shift: ShiftToCopy, rota: Rota, departmentClose: DepartmentClose): ShiftCopy | null {
  const role = shift.role.archivedAt ? shift.staffMember.usualRole : shift.role;
  if (role.departmentId !== rota.departmentId) return null;
  const times = shiftTimesOneWeekLater(shift, departmentClose.timeZone);
  const endsAt = shift.untilClose ? untilCloseEndsAt(times.startsAt, departmentClose) : times.endsAt;
  if (!endsAt) return null;
  return {
    staffMemberId: shift.staffMemberId,
    startsAt: times.startsAt,
    endsAt,
    untilClose: shift.untilClose,
    roleId: role.id,
    notes: shift.notes,
    venueId: rota.venueId,
    rotaId: rota.id,
    departmentId: rota.departmentId,
  };
}

function fitsInOneShift(copy: ShiftCopy | null): copy is ShiftCopy {
  return copy !== null && shiftTimesIssue(copy.startsAt, copy.endsAt) === null;
}

function overlaps(a: ShiftTimes, b: ShiftTimes) {
  return a.staffMemberId === b.staffMemberId && a.startsAt < b.endsAt && a.endsAt > b.startsAt;
}

async function withoutClashes(tx: Prisma.TransactionClient, venueId: string, copies: ShiftCopy[]) {
  const staffMemberIds = [...new Set(copies.map(({ staffMemberId }) => staffMemberId))];
  const active = await lockActiveStaffMembersUntilCommit(tx, venueId, staffMemberIds);
  const forActiveStaff = copies.filter(({ staffMemberId }) => active.has(staffMemberId));
  if (forActiveStaff.length === 0) return [];
  const earliestStart = new Date(Math.min(...forActiveStaff.map(({ startsAt }) => startsAt.getTime())));
  const latestEnd = new Date(Math.max(...forActiveStaff.map(({ endsAt }) => endsAt.getTime())));
  const existing = await findLiveShiftsOfStaffBetween(tx, [...active], earliestStart, latestEnd);
  return forActiveStaff.filter((copy) => !existing.some((shift) => overlaps(copy, shift)));
}

export function createRotaService({
  db,
  clock,
  staffLinkKey,
  emailSender,
  webUrl,
  logger,
  bankHolidays,
}: RotaServiceDependencies) {
  const staffMembers = createStaffMemberService({ db, clock, staffLinkKey });

  async function emailStaffLink(
    staffMember: StaffMember,
    compose: (staffLinkUrl: string) => Email,
  ): Promise<StaffLinkEmailResult> {
    if (!staffMember.email || staffMember.archivedAt) {
      return { staffMember, status: emailStatusSchema.enum.no_email };
    }
    const token = await staffMembers.staffLinkTokenOf(staffMember);
    const email = compose(new URL(`/s/${token}`, webUrl).href);
    const sent = await emailSender.send({ to: staffMember.email, ...email });
    if (!sent.ok) {
      logger.warn({ staffMemberId: staffMember.id }, 'Staff Link email failed');
      return { staffMember, status: emailStatusSchema.enum.failed };
    }
    return { staffMember, status: emailStatusSchema.enum.sent };
  }

  function emailDetails(venue: Venue, weekStart: string, staffMember: StaffMember) {
    return {
      firstName: firstNameOf(staffMember.name),
      venueName: venue.name,
      week: formatLocalDate(weekStart, { withYear: true }),
    };
  }

  async function withStaffLinkTokens(toNotify: StaffMember[]): Promise<StaffMemberToNotify[]> {
    return Promise.all(
      toNotify.map(async (staffMember) => ({
        staffMember,
        staffLinkToken: await staffMembers.staffLinkTokenOf(staffMember),
      })),
    );
  }

  return {
    async statuses(venue: Venue, weekStart: string) {
      const [departments, rotas] = await Promise.all([
        findActiveDepartments(db, venue.id),
        findRotasOfWeek(db, venue.id, weekStart),
      ]);
      return departments.map(({ id }) => ({
        departmentId: id,
        status: rotas.find(({ departmentId }) => departmentId === id)?.status ?? RotaStatus.draft,
      }));
    },

    async get(venue: Venue, department: RotaDepartment, weekStart: string) {
      const rota = await findOrStartRota(db, department, weekStart);
      const [rows, shifts, notified, departmentClose, bankHolidaysInWeek] = await Promise.all([
        findRowsOfRota(db, rota.id),
        findShiftsOfRota(db, rota.id),
        findNotifiedShiftsOfRota(db, rota.id),
        findDepartmentClose(db, venue, department.id),
        bankHolidays.inWeek(venue, weekStart),
      ]);
      const now = clock.now();
      return {
        rota,
        rows,
        restWarnings: await findRestWarnings(db, rota, weekStart, rows, venue.timeZone),
        maximumHoursWarnings: await findMaximumHoursWarnings(db, rota, weekStart, rows),
        shifts: shifts.map((shift) => ({
          shift,
          noCloseTime: isUntilCloseWithNoCloseTime(shift, departmentClose, now),
        })),
        removedShifts: notified.flatMap((shift) => {
          const { removedFrom } = notificationOf(shift, rota.status);
          return removedFrom ? [{ id: shift.id, ...removedFrom }] : [];
        }),
        closedDates: closedDatesIn(weekStart, departmentClose),
        bankHolidays: bankHolidaysInWeek,
      };
    },

    async publish(
      venue: Venue,
      department: RotaDepartment,
      weekStart: string,
    ): Promise<
      ({ ok: true } & NotifyResult<StaffMemberToNotify>) | Refused<'rota_already_published'>
    > {
      const rota = await findOrStartRota(db, department, weekStart);
      const published = await db.$transaction(async (tx) => {
        if (!(await publishDraftRota(tx, rota.id, clock.now()))) return false;
        await markShiftsOfRotaNotified(tx, rota.id);
        return true;
      });
      if (!published) return refuse(apiErrorCode.rota_already_published);
      const onRota = await findActiveStaffMembersOnRota(db, rota.id);
      if (planAllows[venue.plan].staffNotifiedBy === notifiedBy.owner) {
        return { ok: true, notifiedBy: notifiedBy.owner, staffMembers: await withStaffLinkTokens(onRota) };
      }
      const emails = await Promise.all(
        onRota.map((staffMember) =>
          emailStaffLink(staffMember, (staffLinkUrl) => {
            const details = { ...emailDetails(venue, weekStart, staffMember), staffLinkUrl };
            return {
              subject: t('staffLinkEmail.subject', details),
              text: t('staffLinkEmail.body', details),
            };
          }),
        ),
      );
      return { ok: true, notifiedBy: notifiedBy.rota_ready, emails };
    },

    async copyLastWeek(
      venue: Venue,
      department: RotaDepartment,
      weekStart: string,
    ): Promise<
      { ok: true; skippedShifts: number } | Refused<'rota_already_published' | 'rota_has_shifts'>
    > {
      const rota = await findOrStartRota(db, department, weekStart);
      return db.$transaction(async (tx) => {
        await lockRotaUntilCommit(tx, rota.id);
        const refused = await refuseUnlessEmptyDraft(tx, rota.id);
        if (refused) return refused;

        const lastWeekStart = addDays(weekStart, -7);
        const lastWeek = await findLiveShiftsOfActiveStaffInWeek(tx, department.id, lastWeekStart);
        const lastWeekRows = await findRowsOfWeek(tx, department.id, lastWeekStart);
        const activeOnLastWeek = await lockActiveStaffMembersUntilCommit(tx, venue.id, lastWeekRows);
        const departmentClose = await findDepartmentClose(tx, venue, department.id);
        const copies = lastWeek
          .map((shift) => copyOneWeekLater(shift, rota, departmentClose))
          .filter(fitsInOneShift);
        const toCreate = await withoutClashes(tx, venue.id, copies);
        await addRotaRows(tx, rota.id, [...activeOnLastWeek, ...toCreate.map(({ staffMemberId }) => staffMemberId)]);
        await createShifts(tx, toCreate);

        return { ok: true as const, skippedShifts: lastWeek.length - toCreate.length };
      });
    },

    async addRow(
      venue: Venue,
      department: RotaDepartment,
      weekStart: string,
      { staffMemberId, roleId }: NewRotaRow,
    ): Promise<{ ok: true } | Refused<'not_found'>> {
      return db.$transaction(async (tx) => {
        if (!(await lockActiveStaffMemberUntilCommit(tx, { id: staffMemberId, venueId: venue.id }))) {
          return refuse(apiErrorCode.not_found);
        }
        if (roleId && (await findActiveRole(tx, venue.id, roleId))?.departmentId !== department.id) {
          return refuse(apiErrorCode.not_found);
        }
        const rota = await findOrStartRota(tx, department, weekStart);
        await addRotaRows(tx, rota.id, [staffMemberId]);
        if (roleId) await addStaffMemberRole(tx, staffMemberId, roleId);
        return { ok: true as const };
      });
    },

    async removeRow(
      venue: Venue,
      department: RotaDepartment,
      weekStart: string,
      staffMemberId: string,
    ): Promise<{ ok: true } | Refused<'not_found' | 'rota_week_ended' | 'rota_row_shift_started'>> {
      const rota = await findRotaOfWeek(db, department.id, weekStart);
      if (!rota) return refuse(apiErrorCode.not_found);
      return db.$transaction(async (tx) => {
        await lockRotaUntilCommit(tx, rota.id);
        if (!(await lockActiveStaffMemberUntilCommit(tx, { id: staffMemberId, venueId: venue.id }))) {
          return refuse(apiErrorCode.not_found);
        }
        if (!(await hasRotaRow(tx, rota.id, staffMemberId))) return refuse(apiErrorCode.not_found);
        const now = clock.now();
        if (weekStart < weekStartOf(now, venue.timeZone)) return refuse(apiErrorCode.rota_week_ended);
        const shifts = await findLiveShiftsOfStaffMemberOnRota(tx, rota.id, staffMemberId);
        if (shifts.some(({ startsAt }) => startsAt <= now)) return refuse(apiErrorCode.rota_row_shift_started);
        for (const shift of shifts) await deleteShift(tx, shift, now);
        await deleteRotaRow(tx, rota.id, staffMemberId);
        return { ok: true as const };
      });
    },

    async sendUpdates(
      venue: Venue,
      department: RotaDepartment,
      weekStart: string,
    ): Promise<
      ({ ok: true } & NotifyResult<StaffMemberToUpdate>) | Refused<'rota_not_published'>
    > {
      const rota = await findOrStartRota(db, department, weekStart);
      if (rota.status !== RotaStatus.published) return refuse(apiErrorCode.rota_not_published);
      const unsent = await db.$transaction(async (tx) => {
        await lockRotaUntilCommit(tx, rota.id);
        const toSend = (await findLiveAndNotifiedShiftsOfRota(tx, rota.id)).flatMap((shift) => {
          const update = sentUpdateOf(shift, rota.status);
          return update ? [{ shift, update }] : [];
        });
        for (const { shift, update } of toSend) await writeSentUpdate(tx, shift.id, update);
        return toSend.map(({ update }) => update);
      });
      const updates = unsent.flatMap(updatesOf);
      const affected = await findStaffMembers(db, [
        ...new Set(updates.map(({ staffMemberId }) => staffMemberId)),
      ]);
      if (planAllows[venue.plan].staffNotifiedBy === notifiedBy.owner) {
        const toNotify = await withStaffLinkTokens(affected.filter(({ archivedAt }) => !archivedAt));
        return {
          ok: true,
          notifiedBy: notifiedBy.owner,
          staffMembers: toNotify.map((each) => ({
            ...each,
            updates: updatesFor(each.staffMember, updates),
          })),
        };
      }
      const emails = await Promise.all(
        affected.map((staffMember) =>
          emailStaffLink(staffMember, (staffLinkUrl) => {
            const changes = updatesFor(staffMember, updates)
              .map((update) => describeUpdate(update, venue.timeZone))
              .join('\n');
            const details = { ...emailDetails(venue, weekStart, staffMember), staffLinkUrl, changes };
            return {
              subject: t('shiftUpdatesEmail.subject', details),
              text: t('shiftUpdatesEmail.body', details),
            };
          }),
        ),
      );
      return { ok: true, notifiedBy: notifiedBy.rota_ready, emails };
    },
  };
}

export type RotaService = ReturnType<typeof createRotaService>;
