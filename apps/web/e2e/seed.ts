import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { expect, request, type APIRequestContext, type APIResponse, type Page, type Locator } from '@playwright/test';
import {
  confirmedShiftsSchema,
  departmentListSchema,
  departmentSchema,
  formatLocalDate,
  roleListSchema,
  roleSchema,
  shiftFormSchema,
  shiftSchema,
  specialDayListSchema,
  staffLinkSchema,
  staffMemberListSchema,
  staffMemberSchema,
  venueSchema,
  weekStartOf,
  type Plan,
  type Shift,
  type SpecialDayDepartment,
  formatDayOfMonth,
  type BankHolidayArea,
} from '@rota-ready/shared';
import { createClient } from '@supabase/supabase-js';
import pg from 'pg';

export interface Owner {
  baseURL: string;
  email: string;
  password: string;
  api: APIRequestContext;
}

interface ShiftDetails {
  staffMemberId: string;
  date: string;
  startTime: string;
  endTime: string;
  roleId?: string;
  notes?: string;
  departmentName?: string;
  untilClose?: boolean;
}

function requiredEnv(name: string) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set (copy .env.example to .env)`);
  }
  return value;
}

async function ok(response: APIResponse) {
  if (!response.ok()) {
    throw new Error(`${response.url()} answered ${response.status()}: ${await response.text()}`);
  }
  return response.status() === 204 ? null : ((await response.json()) as unknown);
}

function supabaseAuth() {
  return createClient(requiredEnv('VITE_SUPABASE_URL'), requiredEnv('VITE_SUPABASE_PUBLISHABLE_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  }).auth;
}

let serviceRoleKey: string | undefined;

function localServiceRoleKey() {
  const repositoryRootUrl = new URL('../../..', import.meta.url);
  serviceRoleKey ??= (
    JSON.parse(
      execFileSync('pnpm', ['exec', 'supabase', 'status', '-o', 'json'], {
        cwd: fileURLToPath(repositoryRootUrl),
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }),
    ) as { SERVICE_ROLE_KEY: string }
  ).SERVICE_ROLE_KEY;
  return serviceRoleKey;
}

export type Credentials = { email: string; password: string };

export async function signedInDevice(credentials: Credentials) {
  const auth = supabaseAuth();
  const { error } = await auth.signInWithPassword(credentials);
  if (error) {
    throw new Error(`Could not sign in ${credentials.email}: ${error.message}`);
  }
  return async function canStaySignedIn() {
    const { error: refused } = await auth.refreshSession();
    return !refused;
  };
}

export async function signOutEverywhere(credentials: Credentials) {
  const auth = supabaseAuth();
  const signedIn = await auth.signInWithPassword(credentials);
  const signedOut = await auth.signOut({ scope: 'global' });
  if (signedIn.error || signedOut.error) {
    throw new Error(`Could not sign ${credentials.email} out`);
  }
}

export async function createUnconfirmedUser({ email, password }: Credentials) {
  const { error } = await createClient(requiredEnv('VITE_SUPABASE_URL'), localServiceRoleKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  }).auth.admin.createUser({ email, password });
  if (error) {
    throw new Error(`Could not create ${email}: ${error.message}`);
  }
}

export async function ageResetLinkByTwoHours(email: string) {
  const db = new pg.Client({ connectionString: requiredEnv('E2E_ADMIN_DATABASE_URL') });
  await db.connect();
  await db.query("UPDATE auth.users SET recovery_sent_at = now() - interval '2 hours' WHERE email = $1", [email]);
  await db.end();
}

export async function supabaseOwnResetLink(email: string, redirectTo: string) {
  const { data, error } = await createClient(requiredEnv('VITE_SUPABASE_URL'), localServiceRoleKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  }).auth.admin.generateLink({ type: 'recovery', email, options: { redirectTo } });
  if (error) {
    throw new Error(`Could not make a reset link for ${email}: ${error.message}`);
  }
  return data.properties.action_link;
}

async function createConfirmedUser({ email, password }: Credentials) {
  const { error } = await createClient(requiredEnv('VITE_SUPABASE_URL'), localServiceRoleKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  }).auth.admin.createUser({ email, password, email_confirm: true });
  if (error) {
    throw new Error(`Could not create ${email}: ${error.message}`);
  }
}

type OwnerWithTokenArguments = {
  baseURL: string;
  email: string;
  password: string;
  accessToken: string;
};

async function ownerWithToken({ baseURL, email, password, accessToken }: OwnerWithTokenArguments) {
  const api = await request.newContext({
    baseURL,
    extraHTTPHeaders: { authorization: `Bearer ${accessToken}` },
  });
  return { baseURL, email, password, api };
}

export const OWNER_PASSWORD = 'correct-horse-battery-staple';

export async function signUpOwner(
  baseURL: string | undefined,
  { email = `e2e-${randomUUID()}@example.com` }: { email?: string } = {},
): Promise<Owner> {
  if (!baseURL) {
    throw new Error('Set use.baseURL in playwright.config.ts');
  }
  const password = OWNER_PASSWORD;
  await createConfirmedUser({ email, password });
  const { data, error } = await supabaseAuth().signInWithPassword({ email, password });
  if (error) {
    throw new Error(`Could not sign in ${email}: ${error.message}`);
  }
  const owner = await ownerWithToken({ baseURL, email, password, accessToken: data.session.access_token });
  await ok(await owner.api.put('/api/me'));
  return owner;
}

export async function signInOwner(baseURL: string | undefined, { email, password }: Credentials): Promise<Owner> {
  if (!baseURL) {
    throw new Error('Set use.baseURL in playwright.config.ts');
  }
  const { data, error } = await supabaseAuth().signInWithPassword({ email, password });
  if (error) {
    throw new Error(`Could not sign in ${email}: ${error.message}`);
  }
  return ownerWithToken({ baseURL, email, password, accessToken: data.session.access_token });
}

type CreateVenueArguments = { name: string; timeZone: string };

export async function createVenue(owner: Owner, details: CreateVenueArguments) {
  return venueSchema.parse(await ok(await owner.api.post('/api/venues', { data: details })));
}

type NamedInVenue = { venueId: string; name: string };

export async function addRole(owner: Owner, { venueId, name }: NamedInVenue) {
  return roleSchema.parse(await ok(await owner.api.post(`/api/venues/${venueId}/roles`, { data: { name } })));
}

export async function archiveRole(owner: Owner, { venueId, roleId }: { venueId: string; roleId: string }) {
  await ok(await owner.api.post(`/api/venues/${venueId}/roles/${roleId}/archive`));
}

type AddDepartmentArguments = { name: string; currentDepartmentName?: string };

type ArchiveStaffMemberArguments = { venueId: string; staffMemberId: string };

export async function archiveStaffMember(owner: Owner, { venueId, staffMemberId }: ArchiveStaffMemberArguments) {
  await ok(await owner.api.post(`/api/venues/${venueId}/staff-members/${staffMemberId}/archive`));
}

export async function addDepartment(owner: Owner, venueId: string, details: AddDepartmentArguments) {
  return departmentSchema.parse(
    await ok(await owner.api.post(`/api/venues/${venueId}/departments`, { data: details })),
  );
}

type DepartmentNamedArguments = { venueId: string; departmentName: string };

export async function departmentNamed(owner: Owner, { venueId, departmentName }: DepartmentNamedArguments) {
  const departments = departmentListSchema.parse(await ok(await owner.api.get(`/api/venues/${venueId}/departments`)));
  const department = departments.find((candidate) => candidate.name === departmentName);
  if (!department) {
    throw new Error(`The Venue has no ${departmentName} Department`);
  }
  return department;
}

type MoveRoleArguments = { venueId: string; roleId: string; departmentName: string };

export async function moveRole(owner: Owner, { venueId, roleId, departmentName }: MoveRoleArguments) {
  const department = await departmentNamed(owner, { venueId, departmentName });
  await ok(
    await owner.api.post(`/api/venues/${venueId}/roles/${roleId}/move`, { data: { departmentId: department.id } }),
  );
}

type AddRotaRowArguments = { departmentName?: string; weekStart: string; staffMemberId: string };

export async function addRotaRow(owner: Owner, venueId: string, row: AddRotaRowArguments) {
  const departmentPath = await departmentPathOf(owner, { venueId, departmentName: row.departmentName });
  await ok(
    await owner.api.post(`${departmentPath}/rotas/${row.weekStart}/rows`, {
      data: { staffMemberId: row.staffMemberId },
    }),
  );
}

type AddRoleToDepartmentArguments = { venueId: string; name: string; departmentName: string };

export async function addRoleToDepartment(
  owner: Owner,
  { venueId, name, departmentName }: AddRoleToDepartmentArguments,
) {
  const department = await departmentNamed(owner, { venueId, departmentName });
  return roleSchema.parse(
    await ok(await owner.api.post(`/api/venues/${venueId}/roles`, { data: { name, departmentId: department.id } })),
  );
}

type AddStaffMemberArguments = { name: string; roleId: string; email?: string; phone?: string };

export async function addStaffMember(owner: Owner, venueId: string, details: AddStaffMemberArguments) {
  return staffMemberSchema.parse(
    await ok(await owner.api.post(`/api/venues/${venueId}/staff-members`, { data: details })),
  );
}

type SetStaffMemberRolesArguments = {
  venueId: string;
  staffMemberId: string;
  roles: { roleIds: string[]; usualRoleId: string };
};

export async function setStaffMemberRoles(
  owner: Owner,
  { venueId, staffMemberId, roles }: SetStaffMemberRolesArguments,
) {
  return staffMemberSchema.parse(
    await ok(await owner.api.put(`/api/venues/${venueId}/staff-members/${staffMemberId}/roles`, { data: roles })),
  );
}

type SetStaffMemberHoursArguments = {
  venueId: string;
  staffMemberId: string;
  hours: { targetHours: number | null; maximumHours: number | null };
};

export async function setStaffMemberHours(
  owner: Owner,
  { venueId, staffMemberId, hours }: SetStaffMemberHoursArguments,
) {
  await ok(await owner.api.put(`/api/venues/${venueId}/staff-members/${staffMemberId}/hours`, { data: hours }));
}

type SetStaffMemberNoteArguments = { venueId: string; staffMemberId: string; note: string };

export async function setStaffMemberNote(owner: Owner, { venueId, staffMemberId, note }: SetStaffMemberNoteArguments) {
  await ok(await owner.api.put(`/api/venues/${venueId}/staff-members/${staffMemberId}/note`, { data: { note } }));
}

type EditStaffMemberArguments = {
  venueId: string;
  staffMemberId: string;
  contact: { name: string; email: string; phone: string | null };
};

export async function editStaffMember(owner: Owner, { venueId, staffMemberId, contact }: EditStaffMemberArguments) {
  await ok(await owner.api.patch(`/api/venues/${venueId}/staff-members/${staffMemberId}`, { data: contact }));
}

export async function firstDepartmentPath(owner: Owner, venueId: string) {
  const [first] = departmentListSchema.parse(await ok(await owner.api.get(`/api/venues/${venueId}/departments`)));
  if (!first) {
    throw new Error('The Venue has no Department');
  }
  return `/api/venues/${venueId}/departments/${first.id}`;
}

type SetOpeningHoursArguments = { weekdays: number[]; periods: { opensAt: string; closesAt: string }[] };

type DepartmentPathArguments = { venueId: string; departmentName?: string | undefined };

async function departmentPathOf(owner: Owner, { venueId, departmentName }: DepartmentPathArguments) {
  if (!departmentName) {
    return firstDepartmentPath(owner, venueId);
  }
  const { id } = await departmentNamed(owner, { venueId, departmentName });
  return `/api/venues/${venueId}/departments/${id}`;
}

export async function setOpeningHours(owner: Owner, venueId: string, openingHours: SetOpeningHoursArguments) {
  await ok(await owner.api.put(`${await firstDepartmentPath(owner, venueId)}/opening-hours`, { data: openingHours }));
}

type AddShiftNeedArguments = {
  roleId: string;
  weekday: number;
  startTime: string;
  endTime: string | null;
  headcount: number;
};

export async function addShiftNeed(owner: Owner, venueId: string, details: AddShiftNeedArguments) {
  await ok(await owner.api.post(`${await firstDepartmentPath(owner, venueId)}/shift-needs`, { data: details }));
}

type AddClosedSpecialDayArguments = { venueId: string; date: string };

export async function addClosedSpecialDay(owner: Owner, { venueId, date }: AddClosedSpecialDayArguments) {
  await addSpecialDay(owner, { venueId, date, note: null, periods: [] });
}

type AddSpecialDayArguments = AddClosedSpecialDayArguments & {
  note: string | null;
  periods: { opensAt: string; closesAt: string }[];
  repeatsEveryYear?: boolean;
  departments?: SpecialDayDepartment[];
};

export async function addSpecialDay(owner: Owner, { venueId, ...specialDay }: AddSpecialDayArguments) {
  await ok(await owner.api.post(`/api/venues/${venueId}/special-days`, { data: specialDay }));
}

type AddUnavailableDateArguments = {
  venueId: string;
  staffMemberId: string;
  dates: { firstDate: string; lastDate?: string; note?: string };
};

export async function addUnavailableDate(owner: Owner, { venueId, staffMemberId, dates }: AddUnavailableDateArguments) {
  await ok(
    await owner.api.post(`/api/venues/${venueId}/staff-members/${staffMemberId}/unavailable-dates`, { data: dates }),
  );
}

type AddUnavailableEveryWeekArguments = {
  venueId: string;
  staffMemberId: string;
  entry: { days: string; time: string; startsAt?: string; endsAt?: string };
};

export async function addUnavailableEveryWeek(
  owner: Owner,
  { venueId, staffMemberId, entry }: AddUnavailableEveryWeekArguments,
) {
  await ok(
    await owner.api.post(`/api/venues/${venueId}/staff-members/${staffMemberId}/unavailable-every-week`, {
      data: entry,
    }),
  );
}

export async function setCloseDownTime(owner: Owner, venueId: string, closeDownMinutes: number) {
  await ok(await owner.api.patch(await firstDepartmentPath(owner, venueId), { data: { closeDownMinutes } }));
}

type SetDepartmentHoursArguments = {
  venueId: string;
  departmentName: string;
  hours: { weekdays: number[]; periods: { opensAt: string; closesAt: string }[]; closeDownMinutes: number };
};

export async function setBankHolidayArea(owner: Owner, venueId: string, area: BankHolidayArea) {
  await ok(await owner.api.put(`/api/venues/${venueId}/bank-holidays`, { data: { area } }));
}

export async function setDepartmentHours(
  owner: Owner,
  { venueId, departmentName, hours }: SetDepartmentHoursArguments,
) {
  const department = await departmentNamed(owner, { venueId, departmentName });
  const path = `/api/venues/${venueId}/departments/${department.id}`;
  const { closeDownMinutes, ...openingHours } = hours;
  await ok(await owner.api.put(`${path}/opening-hours`, { data: openingHours }));
  await ok(await owner.api.patch(path, { data: { closeDownMinutes } }));
}

export async function roleNamed(owner: Owner, { venueId, name }: NamedInVenue) {
  const roles = roleListSchema.parse(await ok(await owner.api.get(`/api/venues/${venueId}/roles`)));
  const role = roles.find((candidate) => candidate.name === name);
  if (!role) {
    throw new Error(`The Venue has no ${name} Role`);
  }
  return role;
}

export async function staffMemberNamed(owner: Owner, { venueId, name }: NamedInVenue) {
  const staffMembers = staffMemberListSchema.parse(
    await ok(await owner.api.get(`/api/venues/${venueId}/staff-members`)),
  );
  const staffMember = staffMembers.find((candidate) => candidate.name === name);
  if (!staffMember) {
    throw new Error(`The Venue has no Staff Member named ${name}`);
  }
  return staffMember;
}

type AddShiftArguments = { id: string; timeZone: string };

export async function addShift(owner: Owner, venue: AddShiftArguments, details: ShiftDetails) {
  const weekStart = weekStartOf(new Date(`${details.date}T12:00:00Z`), 'UTC');
  const shift = shiftFormSchema(() => ({
    timeZone: venue.timeZone,
    closeDownMinutes: 0,
    days: details.untilClose
      ? [{ date: details.date, closedDay: null, closesAt: [`${details.date}T23:00:00.000Z`] }]
      : [],
  })).parse({
    roleId: '',
    notes: '',
    ...details,
  });
  const departmentPath = await departmentPathOf(owner, { venueId: venue.id, departmentName: details.departmentName });
  return shiftSchema.parse(
    await ok(await owner.api.post(`${departmentPath}/rotas/${weekStart}/shifts`, { data: shift })),
  );
}

type ChangeShiftArguments = {
  venueId: string;
  shift: Shift;
  changes: Partial<Pick<Shift, 'staffMemberId' | 'startsAt' | 'endsAt' | 'untilClose' | 'roleId' | 'notes'>>;
};

function shiftPathFor({ venueId, shift }: Pick<ChangeShiftArguments, 'venueId' | 'shift'>) {
  return `/api/venues/${venueId}/departments/${shift.departmentId}/rotas/${weekStartOf(new Date(shift.startsAt), 'UTC')}/shifts/${shift.id}`;
}

export async function changeShift(owner: Owner, { venueId, shift, changes }: ChangeShiftArguments) {
  const { staffMemberId, startsAt, endsAt, untilClose, roleId, notes } = shift;
  const data = { staffMemberId, startsAt, endsAt, untilClose, roleId, notes: notes ?? '', ...changes };
  const response = await owner.api.patch(shiftPathFor({ venueId, shift }), { data });
  return shiftSchema.parse(await ok(response));
}

export async function deleteShift(owner: Owner, details: Pick<ChangeShiftArguments, 'venueId' | 'shift'>) {
  await ok(await owner.api.delete(shiftPathFor(details)));
}

type PublishWeekArguments = { venueId: string; weekStart: string; departmentName?: string };

export async function publishWeek(owner: Owner, { weekStart, ...department }: PublishWeekArguments) {
  await ok(await owner.api.post(`${await departmentPathOf(owner, department)}/rotas/${weekStart}/publish`));
}

type StaffLinkOfArguments = { venueId: string; staffMemberId: string };

export async function staffLinkOf(owner: Owner, { venueId, staffMemberId }: StaffLinkOfArguments) {
  const { token } = staffLinkSchema.parse(
    await ok(await owner.api.get(`/api/venues/${venueId}/staff-members/${staffMemberId}/staff-link`)),
  );
  return new URL(`/s/${token}`, owner.baseURL).href;
}

type AsStaffMemberArguments = { staffLink: string; shiftId: string };

type Times = { startsAt: string; endsAt: string; untilClose: boolean };

async function asStaffMember(
  owner: Owner,
  { staffLink, shiftId }: AsStaffMemberArguments,
  answer: (staffMember: APIRequestContext, api: string, shown: object) => Promise<APIResponse>,
) {
  const api = `/api/staff-links/${String(new URL(staffLink).pathname.split('/').at(-1))}`;
  const staffMember = await request.newContext({ baseURL: owner.baseURL });
  const page = (await ok(await staffMember.get(api))) as { shifts: (Times & { id: string })[] };
  const { startsAt, endsAt, untilClose } = page.shifts.find(({ id }) => id === shiftId) ?? {};
  const answered = await ok(await answer(staffMember, api, { startsAt, endsAt, untilClose }));
  await staffMember.dispose();
  return answered;
}

export async function markSeenAsStaffMember(owner: Owner, shift: AsStaffMemberArguments) {
  const { confirmedShiftIds } = confirmedShiftsSchema.parse(
    await asStaffMember(owner, shift, (staffMember, api, shown) =>
      staffMember.post(`${api}/confirm-shifts`, { data: { shifts: [{ shiftId: shift.shiftId, shown }] } }),
    ),
  );
  expect(confirmedShiftIds).toEqual([shift.shiftId]);
}

type AskForCoverAsStaffMemberArguments = AsStaffMemberArguments & { reason?: string };

export async function askForCoverAsStaffMember(owner: Owner, { reason, ...shift }: AskForCoverAsStaffMemberArguments) {
  await asStaffMember(owner, shift, (staffMember, api, shown) =>
    staffMember.put(`${api}/shifts/${shift.shiftId}/cover-request`, { data: { asking: true, reason, shown } }),
  );
}

export async function putVenueOnPlan(venueId: string, plan: Plan) {
  const db = new pg.Client({ connectionString: requiredEnv('DATABASE_URL') });
  await db.connect();
  await db.query('UPDATE venues SET plan = $1 WHERE id = $2', [plan, venueId]);
  await db.end();
}

type SignUpManagerArguments = { baseURL: string | undefined; venueId: string };

export async function signUpManager({ baseURL, venueId }: SignUpManagerArguments) {
  const manager = await signUpOwner(baseURL, { email: `e2e-manager-${randomUUID()}@example.com` });
  const user = (await ok(await manager.api.get('/api/me'))) as { id: string };
  const db = new pg.Client({ connectionString: requiredEnv('DATABASE_URL') });
  await db.connect();
  await db.query("INSERT INTO venue_members (user_id, venue_id, role) VALUES ($1, $2, 'manager')", [user.id, venueId]);
  await db.end();
  return manager;
}

export async function giveManagerAccess(manager: Owner, departmentId: string, level: 'view' | 'edit') {
  const user = (await ok(await manager.api.get('/api/me'))) as { id: string };
  const db = new pg.Client({ connectionString: requiredEnv('DATABASE_URL') });
  await db.connect();
  await db.query('INSERT INTO department_access (user_id, department_id, level) VALUES ($1, $2, $3)', [
    user.id,
    departmentId,
    level,
  ]);
  await db.end();
}

export async function removeEverySpecialDay(owner: Owner, venueId: string) {
  const path = `/api/venues/${venueId}/special-days`;
  const specialDays = specialDayListSchema.parse(await ok(await owner.api.get(path)));
  for (const { id } of specialDays) {
    await ok(await owner.api.delete(`${path}/${id}`));
  }
}

export async function removeManagerAccessTo(manager: Owner, departmentId: string) {
  const user = (await ok(await manager.api.get('/api/me'))) as { id: string };
  const db = new pg.Client({ connectionString: requiredEnv('DATABASE_URL') });
  await db.connect();
  await db.query('DELETE FROM department_access WHERE user_id = $1 AND department_id = $2', [user.id, departmentId]);
  await db.end();
}

export async function removeManagerAccess(manager: Owner) {
  const user = (await ok(await manager.api.get('/api/me'))) as { id: string };
  const db = new pg.Client({ connectionString: requiredEnv('DATABASE_URL') });
  await db.connect();
  await db.query('DELETE FROM department_access WHERE user_id = $1', [user.id]);
  await db.end();
}

export async function removeManagerFromVenue(manager: Owner, venueId: string) {
  const user = (await ok(await manager.api.get('/api/me'))) as { id: string };
  const db = new pg.Client({ connectionString: requiredEnv('DATABASE_URL') });
  await db.connect();
  await db.query('DELETE FROM department_access WHERE user_id = $1', [user.id]);
  await db.query('DELETE FROM venue_members WHERE user_id = $1 AND venue_id = $2', [user.id, venueId]);
  await db.end();
}

export async function logIn(page: Page, owner: Owner, venueName: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(owner.email);
  await page.getByLabel('Password').fill(owner.password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(venueName, { timeout: 15_000 });
}

export async function takeBackCoverAsStaffMember(owner: Owner, shift: AsStaffMemberArguments) {
  await asStaffMember(owner, shift, (staffMember, api, shown) =>
    staffMember.put(`${api}/shifts/${shift.shiftId}/cover-request`, { data: { asking: false, shown } }),
  );
}

type WeekLink = 'Next Week' | 'Previous Week' | 'Today';

type GoToWeekArguments = { link: WeekLink; weekStart: string };

type ClickWeekLinkArguments = { link: WeekLink; by?: keyof typeof WAYS_TO_FOLLOW };

const WAYS_TO_FOLLOW = {
  click: (link: Locator) => link.click(),
  enter: (link: Locator) => link.press('Enter'),
  event: (link: Locator) => link.dispatchEvent('click'),
};

export function weekHeadingName(weekStart: string) {
  const onComputer = formatLocalDate(weekStart, { withYear: true });
  return new RegExp(String.raw`^Week of (?:${onComputer}$|${formatDayOfMonth(weekStart)}(?: \S+)? to )`);
}

export async function thisWeekShownTo(page: Page, venueId: string) {
  await page.goto(`/venues/${venueId}/rota`);
  await page.waitForURL(/\/rota\/\d{4}-\d{2}-\d{2}$/);
  const thisWeek = page.url().slice(-10);
  await expect(page.getByRole('heading', { name: weekHeadingName(thisWeek) })).toBeVisible();
  return thisWeek;
}

export async function clickWeekLinkWithoutWaiting(page: Page, { link, by = 'click' }: ClickWeekLinkArguments) {
  await WAYS_TO_FOLLOW[by](page.getByRole('link', { name: link, includeHidden: by === 'event' }));
}

export async function goToWeek(page: Page, { link, weekStart }: GoToWeekArguments) {
  await clickWeekLinkWithoutWaiting(page, { link });
  await expect(page.getByRole('heading', { name: weekHeadingName(weekStart) })).toBeVisible();
}
