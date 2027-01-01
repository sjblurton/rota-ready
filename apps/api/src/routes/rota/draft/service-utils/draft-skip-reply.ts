import { DAILY_REST_HOURS, formatLocalDate, MOST_DAYS_A_WEEK, shiftSkipCode, type ShiftSkip } from '@rota-ready/shared';
import { duration } from './draft-duration.js';

export interface SkipSubject {
  staffMember: string;
  role: string;
}

function dateText(localDate: string | undefined) {
  return localDate ? `${formatLocalDate(localDate)} (${localDate})` : 'that day';
}

function skipReply({ code, minutes = 0, date, department }: ShiftSkip, { staffMember, role }: SkipSubject) {
  switch (code) {
    case shiftSkipCode.bad_proposal: {
      return 'The Shift was not in the shape the tool asks for.';
    }
    case shiftSkipCode.unknown_staff_member: {
      return `${staffMember} is not a Staff Member in <staff>.`;
    }
    case shiftSkipCode.outside_week: {
      return 'The Shift does not start in this Week.';
    }
    case shiftSkipCode.already_started: {
      return 'The Shift would already have started.';
    }
    case shiftSkipCode.rota_published: {
      return 'The Rota has been Published, so no more Shifts can be added.';
    }
    case shiftSkipCode.staff_member_left: {
      return `${staffMember} no longer works here.`;
    }
    case shiftSkipCode.role_not_in_department: {
      return `"${role}" is not one of this Department's Roles.`;
    }
    case shiftSkipCode.no_close: {
      return 'The Department has no close time after that start.';
    }
    case shiftSkipCode.bad_times: {
      return 'The Shift is too long, or ends before it starts.';
    }
    case shiftSkipCode.overlaps: {
      return `${staffMember} already has a Shift at that time${department ? `, in the ${department} Department` : ''}.`;
    }
    case shiftSkipCode.unavailable: {
      return `${staffMember} is Unavailable on ${dateText(date)}.`;
    }
    case shiftSkipCode.over_maximum_hours: {
      return `${staffMember} would be ${duration(minutes)} over their Maximum Hours for the Week, counting their Shifts in every Department. Give them fewer or shorter Shifts, or give this Shift to someone else.`;
    }
    case shiftSkipCode.daily_rest: {
      return `${staffMember} would have ${duration(minutes)} rest between working days, and needs at least ${DAILY_REST_HOURS} hours.`;
    }
    case shiftSkipCode.venue_closed: {
      return minutes > 0
        ? `The Shift runs ${duration(minutes)} past closing plus Close-down Time on ${dateText(date)}.`
        : `The Department is closed on ${dateText(date)}. Only propose Shifts on days it is open.`;
    }
    case shiftSkipCode.sixth_day: {
      return `${staffMember} works six days or more in the Week before or after, so a draft gives them at most ${MOST_DAYS_A_WEEK} days this Week. Give this Shift to someone else. If nobody can, leave it and name it in your reply.`;
    }
    case shiftSkipCode.role_not_worked: {
      return `${staffMember} cannot work the ${role} Role.`;
    }
  }
}

export function skipReplies(skips: ShiftSkip[], subject: SkipSubject) {
  return skips.map((skip) => skipReply(skip, subject)).join(' ');
}
