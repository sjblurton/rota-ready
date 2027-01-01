import { z } from 'zod';
import { notifiedBy } from '../venue/plan.js';
import { sendUpdatesResultSchema } from './notify-staff.js';
import { rotaSchema } from './rota.js';
import { refusedShiftDaySchema } from './shift-days.js';
import { shiftSchema } from './shift.js';
import { unavailableDateSchema } from '../staff/unavailable-date.js';
import { weekUnavailableSchema } from '../staff/unavailable-clash.js';

export const managerShiftSchema = shiftSchema.pick({
  id: true,
  version: true,
  staffMemberId: true,
  startsAt: true,
  endsAt: true,
  untilClose: true,
  roleId: true,
  role: true,
  departmentId: true,
  notes: true,
  response: true,
  coverRequest: true,
  started: true,
  changed: true,
  added: true,
  noCloseTime: true,
  notFollowingClose: true,
  drafted: true,
});

export const managerShiftDaysSchema = z.object({
  added: z.array(managerShiftSchema),
  refused: z.array(refusedShiftDaySchema),
});

const managerUnavailableDateSchema = unavailableDateSchema.extend({ note: z.null() });

const managerUnavailableSchema = weekUnavailableSchema.extend({
  dates: z.array(managerUnavailableDateSchema),
});

export const managerRotaSchema = rotaSchema
  .pick({
    weekStart: true,
    status: true,
    rows: true,
    otherDepartmentShifts: true,
    removedShifts: true,
    closedDates: true,
    bankHolidays: true,
    specialDays: true,
    restWarnings: true,
    maximumHoursWarnings: true,
    hours: true,
    unavailableWarnings: true,
    closes: true,
    hasEarlierShifts: true,
    archivedDepartment: true,
  })
  .extend({ shifts: z.array(managerShiftSchema), unavailable: managerUnavailableSchema });

export const managerCopyLastWeekResultSchema = z.object({
  rota: managerRotaSchema,
  skippedShifts: z.number().int().nonnegative(),
});

const updatesSchema = sendUpdatesResultSchema.options[1].shape.emails.element.shape.updates;

const managerEmailSchema = sendUpdatesResultSchema.options[1].shape.emails.element
  .pick({ staffMemberId: true, name: true, status: true })
  .extend({ phone: z.null(), staffLinkToken: z.null() });

export const managerPublishResultSchema = z.object({
  notifiedBy: z.literal(notifiedBy.rota_ready),
  emails: z.array(managerEmailSchema),
});

export const managerSendUpdatesResultSchema = z.object({
  notifiedBy: z.literal(notifiedBy.rota_ready),
  emails: z.array(managerEmailSchema.extend({ updates: updatesSchema })),
});
