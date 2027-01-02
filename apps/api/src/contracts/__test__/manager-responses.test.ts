import { readdirSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { memberRole } from '@rota-ready/shared';
import { answerSchemaFor, type AnyContract } from '#src/contracts/endpoint.js';

const ROUTES = new URL('../../routes/', import.meta.url);

interface JsonSchema {
  type?: string | undefined;
  properties?: Record<string, JsonSchema> | undefined;
  items?: JsonSchema | undefined;
  anyOf?: JsonSchema[] | undefined;
  oneOf?: JsonSchema[] | undefined;
  additionalProperties?: boolean | JsonSchema | undefined;
}

interface Field {
  path: string;
  type: string | undefined;
}

const WALKED_OR_HOLDING_NO_FIELDS = new Set(
  '$schema additionalProperties anyOf const default enum exclusiveMinimum format items maxItems maxLength maximum minItems minLength minimum oneOf pattern properties required type'.split(
    ' ',
  ),
);

function unwalkedOf(schema: JsonSchema, path: string): Field[] {
  const unknown = Object.keys(schema).filter((keyword) => !WALKED_OR_HOLDING_NO_FIELDS.has(keyword));
  const isOpen = schema.type === 'object' && schema.additionalProperties !== false;
  const isAnything = Object.keys(schema).every((keyword) => keyword === '$schema');
  const found = [...unknown, ...(isOpen ? ['additionalProperties'] : []), ...(isAnything ? ['anything'] : [])];
  return found.map((keyword) => ({ path: `${path}?${keyword}`, type: undefined }));
}

function fieldsOf(schema: JsonSchema, path = ''): Field[] {
  const branches = [...(schema.anyOf ?? []), ...(schema.oneOf ?? []), ...(schema.items ? [schema.items] : [])];
  const own = Object.entries(schema.properties ?? {}).flatMap(([name, inner]) => {
    const below = path ? `${path}.${name}` : name;
    return [{ path: below, type: inner.type }, ...fieldsOf(inner, below)];
  });
  return [...unwalkedOf(schema, path), ...own, ...branches.flatMap((branch) => fieldsOf(branch, path))];
}

const OPEN_TO_AN_EDITOR = new Set(['departmentEditor', 'venueEditor']);

async function contractsOpenToAnEditor() {
  const files = readdirSync(ROUTES, { recursive: true, encoding: 'utf8' }).filter((file) =>
    file.endsWith('-contract.ts'),
  );
  const modules = await Promise.all(
    files.map(async (file) => (await import(new URL(file, ROUTES).href)) as Record<string, AnyContract>),
  );
  return modules
    .flatMap((exported) => Object.values(exported))
    .filter((declared) => OPEN_TO_AN_EDITOR.has(declared.access))
    .toSorted((a, b) => `${a.path} ${a.method}`.localeCompare(`${b.path} ${b.method}`));
}

function nameOf({ method, path }: AnyContract) {
  return `${method} ${path.replace('/api/venues/{venueId}', '')}`;
}

function managerAnswerOf({ response }: AnyContract): Field[] {
  const schema = 'schema' in response ? answerSchemaFor(response, memberRole.manager) : undefined;
  const sent = 'events' in response ? response.events : schema;
  return sent ? fieldsOf(z.toJSONSchema(sent, { io: 'output' }) as JsonSchema) : [];
}

function pathsOf(declared: AnyContract) {
  return [...new Set(managerAnswerOf(declared).map(({ path }) => path))].join(' ');
}

describe('when a Manager who can edit is answered', () => {
  let contracts: AnyContract[];

  beforeAll(async () => {
    contracts = await contractsOpenToAnEditor();
  });

  it("have a schema of their own wherever the Owner's answer holds a Staff Member, a Shift or a Rota", () => {
    const withTheirOwn = contracts.filter(({ response }) => 'managerSchema' in response);
    const routes = withTheirOwn.map(nameOf);
    expect(routes.toSorted()).toEqual(
      [
        'post /departments/{departmentId}/rotas/{weekStart}/copy-last-week',
        'post /departments/{departmentId}/rotas/{weekStart}/publish',
        'post /departments/{departmentId}/rotas/{weekStart}/send-updates',
        'post /departments/{departmentId}/rotas/{weekStart}/shift-days',
        'patch /departments/{departmentId}/rotas/{weekStart}/shifts/{shiftId}',
        'post /departments/{departmentId}/rotas/{weekStart}/shifts',
        'get /departments/{departmentId}/rotas/{weekStart}',
        'get /staff-members',
      ].toSorted(),
    );
  });

  it('can only hold null, at any depth, where the Owner has a contact detail, a note or a Staff Link', () => {
    const privateFields = contracts
      .flatMap(managerAnswerOf)
      .filter(({ path }) => /(^|\.)(email|phone|staffLinkToken|note)$/.test(path));
    expect(new Set(privateFields.map(({ type }) => type))).toEqual(new Set(['null']));
  });

  it("hold these fields and no others, so a field added to the Owner's answer is added here on purpose", () => {
    expect(Object.fromEntries(contracts.map((declared) => [nameOf(declared), pathsOf(declared)]))).toEqual({
      'delete /departments/{departmentId}/rotas/{weekStart}/drafted-shifts': 'removedShiftIds',
      'delete /departments/{departmentId}/rotas/{weekStart}/rows/{staffMemberId}': '',
      'delete /departments/{departmentId}/rotas/{weekStart}/shifts/{shiftId}': '',
      'get /departments/{departmentId}/comparisons/{weekStart}':
        'weeks weeks.weekStart weeks.isDraft staff staff.staffMemberId staff.name staff.workedMinutes staff.lateShifts staff.weekends staff.weekends.saturday staff.weekends.sunday staff.unavailableWeeks staff.unavailableDays staff.firstOnRota staff.otherDepartments',
      'get /departments/{departmentId}/rotas/{weekStart}':
        'weekStart status rows rows.staffMemberId otherDepartmentShifts otherDepartmentShifts.department otherDepartmentShifts.startsAt otherDepartmentShifts.endsAt otherDepartmentShifts.untilClose otherDepartmentShifts.staffMemberId removedShifts removedShifts.id removedShifts.staffMemberId removedShifts.startsAt removedShifts.endsAt removedShifts.untilClose closedDates bankHolidays bankHolidays.date bankHolidays.title specialDays specialDays.date specialDays.name specialDays.changedPeriods specialDays.changedPeriods.opensAt specialDays.changedPeriods.closesAt restWarnings restWarnings.restMinutes restWarnings.otherShiftComes restWarnings.otherShift restWarnings.otherShift.startsAt restWarnings.otherShift.endsAt restWarnings.otherShift.untilClose restWarnings.otherShift.department restWarnings.rule restWarnings.shiftId restWarnings.staffMemberId restWarnings.longestRestMinutes maximumHoursWarnings maximumHoursWarnings.staffMemberId maximumHoursWarnings.workedMinutes maximumHoursWarnings.maximumMinutes maximumHoursWarnings.otherDepartments maximumHoursWarnings.otherDepartments.department maximumHoursWarnings.otherDepartments.minutes hours hours.staffMemberId hours.workedMinutes hours.targetMinutes hours.maximumMinutes unavailableWarnings unavailableWarnings.shiftId unavailableWarnings.clashes unavailableWarnings.clashes.date unavailableWarnings.clashes.allDay unavailableWarnings.clashes.times unavailableWarnings.clashes.times.startsAt unavailableWarnings.clashes.times.endsAt closes closes.departmentId closes.closeDownMinutes closes.days closes.days.date closes.days.closedDay closes.days.closedDay.closedBy closes.days.closedDay.weekday closes.days.closesAt hasEarlierShifts archivedDepartment shifts shifts.id shifts.version shifts.staffMemberId shifts.startsAt shifts.endsAt shifts.untilClose shifts.roleId shifts.role shifts.departmentId shifts.notes shifts.response shifts.coverRequest shifts.coverRequest.reason shifts.started shifts.changed shifts.added shifts.noCloseTime shifts.notFollowingClose shifts.drafted unavailable unavailable.dates unavailable.dates.id unavailable.dates.staffMemberId unavailable.dates.firstDate unavailable.dates.lastDate unavailable.dates.note unavailable.everyWeek unavailable.everyWeek.id unavailable.everyWeek.staffMemberId unavailable.everyWeek.days unavailable.everyWeek.startsAt unavailable.everyWeek.endsAt',
      'get /departments/{departmentId}/rotas/{weekStart}/discard-changes':
        'seen changes changes.shiftId changes.current changes.current.startsAt changes.current.endsAt changes.current.untilClose changes.current.name changes.lastSent changes.lastSent.startsAt changes.lastSent.endsAt changes.lastSent.untilClose changes.lastSent.name changes.keptReason comingBack comingBack.staffMemberId comingBack.name',
      'get /departments/{departmentId}/rotas/{weekStart}/draft': 'draftsLeft draftsPerMonth needsCover',
      'get /departments/{departmentId}/rotas/{weekStart}/shift-need-shortfalls':
        'shiftNeedId date role startTime endTime short people people.staffMemberId people.name people.reasons people.reasons.code people.reasons.minutes people.reasons.date people.reasons.department',
      'get /departments/{departmentId}/staff-members/{staffMemberId}/days-worked/{weekStart}':
        'weekends weekends.weekStart weekends.isDraft weekends.saturday weekends.sunday bigDays bigDays.kind bigDays.title bigDays.date bigDays.inThisWeek bigDays.lastTime bigDays.lastTime.date bigDays.lastTime.state',
      'get /departments/{departmentId}/staff-members/{staffMemberId}/recent-shift-times':
        'own times times.startTime times.endTime closingStartTime',
      'get /roles': 'id name departmentId',
      'get /staff-members':
        'id name usualRole usualRole.id usualRole.name roles roles.id roles.name targetHours maximumHours version email phone note',
      'get /staff-members/{staffMemberId}/busy-times/{date}': 'shifts shifts.id shifts.startsAt shifts.endsAt',
      'get /staff-members/{staffMemberId}/days-worked/{weekStart}':
        'weekends weekends.saturday weekends.saturday.date weekends.saturday.state weekends.sunday weekends.sunday.date weekends.sunday.state lastWeekendDays lastWeekendDays.worked lastWeekendDays.recorded bigDays bigDays.kind bigDays.title bigDays.date bigDays.inThisWeek bigDays.lastTime bigDays.lastTime.date bigDays.lastTime.state',
      'patch /departments/{departmentId}/rotas/{weekStart}/shifts/{shiftId}':
        'id version staffMemberId startsAt endsAt untilClose roleId role departmentId notes response coverRequest coverRequest.reason started changed added noCloseTime notFollowingClose drafted',
      'post /departments/{departmentId}/rotas/{weekStart}/copy-last-week':
        'rota rota.weekStart rota.status rota.rows rota.rows.staffMemberId rota.otherDepartmentShifts rota.otherDepartmentShifts.department rota.otherDepartmentShifts.startsAt rota.otherDepartmentShifts.endsAt rota.otherDepartmentShifts.untilClose rota.otherDepartmentShifts.staffMemberId rota.removedShifts rota.removedShifts.id rota.removedShifts.staffMemberId rota.removedShifts.startsAt rota.removedShifts.endsAt rota.removedShifts.untilClose rota.closedDates rota.bankHolidays rota.bankHolidays.date rota.bankHolidays.title rota.specialDays rota.specialDays.date rota.specialDays.name rota.specialDays.changedPeriods rota.specialDays.changedPeriods.opensAt rota.specialDays.changedPeriods.closesAt rota.restWarnings rota.restWarnings.restMinutes rota.restWarnings.otherShiftComes rota.restWarnings.otherShift rota.restWarnings.otherShift.startsAt rota.restWarnings.otherShift.endsAt rota.restWarnings.otherShift.untilClose rota.restWarnings.otherShift.department rota.restWarnings.rule rota.restWarnings.shiftId rota.restWarnings.staffMemberId rota.restWarnings.longestRestMinutes rota.maximumHoursWarnings rota.maximumHoursWarnings.staffMemberId rota.maximumHoursWarnings.workedMinutes rota.maximumHoursWarnings.maximumMinutes rota.maximumHoursWarnings.otherDepartments rota.maximumHoursWarnings.otherDepartments.department rota.maximumHoursWarnings.otherDepartments.minutes rota.hours rota.hours.staffMemberId rota.hours.workedMinutes rota.hours.targetMinutes rota.hours.maximumMinutes rota.unavailableWarnings rota.unavailableWarnings.shiftId rota.unavailableWarnings.clashes rota.unavailableWarnings.clashes.date rota.unavailableWarnings.clashes.allDay rota.unavailableWarnings.clashes.times rota.unavailableWarnings.clashes.times.startsAt rota.unavailableWarnings.clashes.times.endsAt rota.closes rota.closes.departmentId rota.closes.closeDownMinutes rota.closes.days rota.closes.days.date rota.closes.days.closedDay rota.closes.days.closedDay.closedBy rota.closes.days.closedDay.weekday rota.closes.days.closesAt rota.hasEarlierShifts rota.archivedDepartment rota.shifts rota.shifts.id rota.shifts.version rota.shifts.staffMemberId rota.shifts.startsAt rota.shifts.endsAt rota.shifts.untilClose rota.shifts.roleId rota.shifts.role rota.shifts.departmentId rota.shifts.notes rota.shifts.response rota.shifts.coverRequest rota.shifts.coverRequest.reason rota.shifts.started rota.shifts.changed rota.shifts.added rota.shifts.noCloseTime rota.shifts.notFollowingClose rota.shifts.drafted rota.unavailable rota.unavailable.dates rota.unavailable.dates.id rota.unavailable.dates.staffMemberId rota.unavailable.dates.firstDate rota.unavailable.dates.lastDate rota.unavailable.dates.note rota.unavailable.everyWeek rota.unavailable.everyWeek.id rota.unavailable.everyWeek.staffMemberId rota.unavailable.everyWeek.days rota.unavailable.everyWeek.startsAt rota.unavailable.everyWeek.endsAt skippedShifts',
      'post /departments/{departmentId}/rotas/{weekStart}/discard-changes': '',
      'post /departments/{departmentId}/rotas/{weekStart}/draft':
        'event data data.id data.version data.staffMemberId data.startsAt data.endsAt data.untilClose data.roleId data.role data.departmentId data.notes data.response data.coverRequest data.coverRequest.reason data.started data.changed data.added data.noCloseTime data.notFollowingClose data.drafted data.staffMember data.date data.start data.end data.reasons data.reasons.code data.reasons.minutes data.reasons.date data.reasons.department data.reply data.unmetShiftNeeds data.code',
      'post /departments/{departmentId}/rotas/{weekStart}/publish':
        'notifiedBy emails emails.staffMemberId emails.name emails.status emails.phone emails.staffLinkToken',
      'post /departments/{departmentId}/rotas/{weekStart}/rest-warnings':
        'restWarnings restWarnings.restMinutes restWarnings.otherShiftComes restWarnings.otherShift restWarnings.otherShift.startsAt restWarnings.otherShift.endsAt restWarnings.otherShift.untilClose restWarnings.otherShift.department',
      'post /departments/{departmentId}/rotas/{weekStart}/rows': 'staffMemberId',
      'post /departments/{departmentId}/rotas/{weekStart}/send-updates':
        'notifiedBy emails emails.staffMemberId emails.name emails.status emails.phone emails.staffLinkToken emails.updates emails.updates.startsAt emails.updates.endsAt emails.updates.untilClose emails.updates.kind emails.updates.previous emails.updates.previous.startsAt emails.updates.previous.endsAt emails.updates.previous.untilClose',
      'post /departments/{departmentId}/rotas/{weekStart}/shift-days':
        'added added.id added.version added.staffMemberId added.startsAt added.endsAt added.untilClose added.roleId added.role added.departmentId added.notes added.response added.coverRequest added.coverRequest.reason added.started added.changed added.added added.noCloseTime added.notFollowingClose added.drafted refused refused.startsAt refused.code refused.otherDepartmentShift refused.otherDepartmentShift.department refused.otherDepartmentShift.startsAt refused.otherDepartmentShift.endsAt refused.otherDepartmentShift.untilClose',
      'post /departments/{departmentId}/rotas/{weekStart}/shifts':
        'id version staffMemberId startsAt endsAt untilClose roleId role departmentId notes response coverRequest coverRequest.reason started changed added noCloseTime notFollowingClose drafted',
    });
  });
});
