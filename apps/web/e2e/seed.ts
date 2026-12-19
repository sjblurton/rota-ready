import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { expect, request, type APIRequestContext, type APIResponse, type Page } from '@playwright/test';
import {
  departmentListSchema,
  departmentSchema,
  formatLocalDate,
  roleListSchema,
  roleSchema,
  shiftFormSchema,
  shiftSchema,
  staffLinkSchema,
  staffMemberListSchema,
  staffMemberSchema,
  venueSchema,
  weekStartOf,
  type Plan,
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
}

function requiredEnv(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set (copy .env.example to .env)`);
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
  serviceRoleKey ??= (
    JSON.parse(
      execFileSync('pnpm', ['exec', 'supabase', 'status', '-o', 'json'], {
        cwd: fileURLToPath(new URL('../../..', import.meta.url)),
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }),
    ) as { SERVICE_ROLE_KEY: string }
  ).SERVICE_ROLE_KEY;
  return serviceRoleKey;
}

async function createConfirmedUser(email: string, password: string) {
  const { error } = await createClient(requiredEnv('VITE_SUPABASE_URL'), localServiceRoleKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  }).auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw new Error(`Could not create ${email}: ${error.message}`);
}

async function ownerWithToken({
  baseURL,
  email,
  password,
  accessToken,
}: {
  baseURL: string;
  email: string;
  password: string;
  accessToken: string;
}) {
  const api = await request.newContext({
    baseURL,
    extraHTTPHeaders: { authorization: `Bearer ${accessToken}` },
  });
  return { baseURL, email, password, api };
}

export const OWNER_PASSWORD = 'correct-horse-battery-staple';

export async function signUpOwner(
  baseURL: string | undefined,
  email = `e2e-${randomUUID()}@example.com`,
): Promise<Owner> {
  if (!baseURL) throw new Error('Set use.baseURL in playwright.config.ts');
  const password = OWNER_PASSWORD;
  await createConfirmedUser(email, password);
  const { data, error } = await supabaseAuth().signInWithPassword({ email, password });
  if (error) throw new Error(`Could not sign in ${email}: ${error.message}`);
  const owner = await ownerWithToken({ baseURL, email, password, accessToken: data.session.access_token });
  await ok(await owner.api.put('/api/me'));
  return owner;
}

export async function signInOwner(
  baseURL: string | undefined,
  { email, password }: { email: string; password: string },
): Promise<Owner> {
  if (!baseURL) throw new Error('Set use.baseURL in playwright.config.ts');
  const { data, error } = await supabaseAuth().signInWithPassword({ email, password });
  if (error) throw new Error(`Could not sign in ${email}: ${error.message}`);
  return ownerWithToken({ baseURL, email, password, accessToken: data.session.access_token });
}

export async function createVenue(owner: Owner, details: { name: string; timeZone: string }) {
  return venueSchema.parse(await ok(await owner.api.post('/api/venues', { data: details })));
}

export async function addRole(owner: Owner, venueId: string, name: string) {
  return roleSchema.parse(await ok(await owner.api.post(`/api/venues/${venueId}/roles`, { data: { name } })));
}

export async function addDepartment(
  owner: Owner,
  venueId: string,
  details: { name: string; currentDepartmentName?: string },
) {
  return departmentSchema.parse(
    await ok(await owner.api.post(`/api/venues/${venueId}/departments`, { data: details })),
  );
}

async function departmentNamed(owner: Owner, venueId: string, departmentName: string) {
  const departments = departmentListSchema.parse(await ok(await owner.api.get(`/api/venues/${venueId}/departments`)));
  const department = departments.find((candidate) => candidate.name === departmentName);
  if (!department) throw new Error(`The Venue has no ${departmentName} Department`);
  return department;
}

export async function moveRole(
  owner: Owner,
  { venueId, roleId, departmentName }: { venueId: string; roleId: string; departmentName: string },
) {
  const department = await departmentNamed(owner, venueId, departmentName);
  await ok(
    await owner.api.post(`/api/venues/${venueId}/roles/${roleId}/move`, { data: { departmentId: department.id } }),
  );
}

export async function addRotaRow(
  owner: Owner,
  venueId: string,
  row: { departmentName: string; weekStart: string; staffMemberId: string },
) {
  const department = await departmentNamed(owner, venueId, row.departmentName);
  await ok(
    await owner.api.post(`/api/venues/${venueId}/departments/${department.id}/rotas/${row.weekStart}/rows`, {
      data: { staffMemberId: row.staffMemberId },
    }),
  );
}

export async function addRoleToDepartment(
  owner: Owner,
  { venueId, name, departmentName }: { venueId: string; name: string; departmentName: string },
) {
  const department = await departmentNamed(owner, venueId, departmentName);
  return roleSchema.parse(
    await ok(await owner.api.post(`/api/venues/${venueId}/roles`, { data: { name, departmentId: department.id } })),
  );
}

export async function addStaffMember(
  owner: Owner,
  venueId: string,
  details: { name: string; roleId: string; email?: string; phone?: string },
) {
  return staffMemberSchema.parse(
    await ok(await owner.api.post(`/api/venues/${venueId}/staff-members`, { data: details })),
  );
}

export async function setStaffMemberRoles(
  owner: Owner,
  {
    venueId,
    staffMemberId,
    roles,
  }: { venueId: string; staffMemberId: string; roles: { roleIds: string[]; usualRoleId: string } },
) {
  return staffMemberSchema.parse(
    await ok(await owner.api.put(`/api/venues/${venueId}/staff-members/${staffMemberId}/roles`, { data: roles })),
  );
}

export async function setStaffMemberHours(
  owner: Owner,
  {
    venueId,
    staffMemberId,
    hours,
  }: { venueId: string; staffMemberId: string; hours: { targetHours: number | null; maximumHours: number | null } },
) {
  await ok(await owner.api.put(`/api/venues/${venueId}/staff-members/${staffMemberId}/hours`, { data: hours }));
}

async function firstDepartmentPath(owner: Owner, venueId: string) {
  const [first] = departmentListSchema.parse(await ok(await owner.api.get(`/api/venues/${venueId}/departments`)));
  if (!first) throw new Error('The Venue has no Department');
  return `/api/venues/${venueId}/departments/${first.id}`;
}

export async function setOpeningHours(
  owner: Owner,
  venueId: string,
  openingHours: { weekdays: number[]; periods: { opensAt: string; closesAt: string }[] },
) {
  await ok(await owner.api.put(`${await firstDepartmentPath(owner, venueId)}/opening-hours`, { data: openingHours }));
}

export async function addShiftNeed(
  owner: Owner,
  venueId: string,
  details: { roleId: string; weekday: number; startTime: string; endTime: string; headcount: number },
) {
  await ok(await owner.api.post(`${await firstDepartmentPath(owner, venueId)}/shift-needs`, { data: details }));
}

export async function addClosedSpecialDay(owner: Owner, venueId: string, date: string) {
  await ok(await owner.api.post(`/api/venues/${venueId}/special-days`, { data: { date, note: null, periods: [] } }));
}

export async function addUnavailableDate(
  owner: Owner,
  {
    venueId,
    staffMemberId,
    dates,
  }: { venueId: string; staffMemberId: string; dates: { firstDate: string; lastDate?: string; note?: string } },
) {
  await ok(
    await owner.api.post(`/api/venues/${venueId}/staff-members/${staffMemberId}/unavailable-dates`, { data: dates }),
  );
}

export async function addUnavailableEveryWeek(
  owner: Owner,
  {
    venueId,
    staffMemberId,
    entry,
  }: {
    venueId: string;
    staffMemberId: string;
    entry: { days: string; time: string; startsAt?: string; endsAt?: string };
  },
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

export async function setDepartmentHours(
  owner: Owner,
  {
    venueId,
    departmentName,
    hours,
  }: {
    venueId: string;
    departmentName: string;
    hours: { weekdays: number[]; periods: { opensAt: string; closesAt: string }[]; closeDownMinutes: number };
  },
) {
  const department = await departmentNamed(owner, venueId, departmentName);
  const path = `/api/venues/${venueId}/departments/${department.id}`;
  const { closeDownMinutes, ...openingHours } = hours;
  await ok(await owner.api.put(`${path}/opening-hours`, { data: openingHours }));
  await ok(await owner.api.patch(path, { data: { closeDownMinutes } }));
}

export async function roleNamed(owner: Owner, venueId: string, name: string) {
  const roles = roleListSchema.parse(await ok(await owner.api.get(`/api/venues/${venueId}/roles`)));
  const role = roles.find((candidate) => candidate.name === name);
  if (!role) throw new Error(`The Venue has no ${name} Role`);
  return role;
}

export async function staffMemberNamed(owner: Owner, venueId: string, name: string) {
  const staffMembers = staffMemberListSchema.parse(
    await ok(await owner.api.get(`/api/venues/${venueId}/staff-members`)),
  );
  const staffMember = staffMembers.find((candidate) => candidate.name === name);
  if (!staffMember) throw new Error(`The Venue has no Staff Member named ${name}`);
  return staffMember;
}

export async function addShift(owner: Owner, venue: { id: string; timeZone: string }, details: ShiftDetails) {
  const weekStart = weekStartOf(new Date(`${details.date}T12:00:00Z`), 'UTC');
  const shift = shiftFormSchema(() => ({ timeZone: venue.timeZone, closeDownMinutes: 0, days: [] })).parse({
    roleId: '',
    notes: '',
    ...details,
  });
  return shiftSchema.parse(
    await ok(
      await owner.api.post(`${await firstDepartmentPath(owner, venue.id)}/rotas/${weekStart}/shifts`, { data: shift }),
    ),
  );
}

export async function publishWeek(owner: Owner, venueId: string, weekStart: string) {
  await ok(await owner.api.post(`${await firstDepartmentPath(owner, venueId)}/rotas/${weekStart}/publish`));
}

export async function staffLinkOf(owner: Owner, venueId: string, staffMemberId: string) {
  const { token } = staffLinkSchema.parse(
    await ok(await owner.api.get(`/api/venues/${venueId}/staff-members/${staffMemberId}/staff-link`)),
  );
  return new URL(`/s/${token}`, owner.baseURL).href;
}

export async function respondAsStaffMember(
  owner: Owner,
  {
    staffLink,
    shiftId,
    response,
  }: {
    staffLink: string;
    shiftId: string;
    response: { response: 'confirmed' } | { response: 'declined'; declineReason: string };
  },
) {
  const token = new URL(staffLink).pathname.split('/').at(-1);
  const staffMember = await request.newContext({ baseURL: owner.baseURL });
  const page = (await ok(await staffMember.get(`/api/staff-links/${String(token)}`))) as {
    shifts: { id: string; startsAt: string; endsAt: string; untilClose: boolean }[];
  };
  const { startsAt, endsAt, untilClose } = page.shifts.find(({ id }) => id === shiftId) ?? {};
  await ok(
    await staffMember.put(`/api/staff-links/${String(token)}/shifts/${shiftId}/response`, {
      data: { ...response, shown: { startsAt, endsAt, untilClose } },
    }),
  );
  await staffMember.dispose();
}

export async function putVenueOnPlan(venueId: string, plan: Plan) {
  const db = new pg.Client({ connectionString: requiredEnv('DATABASE_URL') });
  await db.connect();
  await db.query('UPDATE venues SET plan = $1 WHERE id = $2', [plan, venueId]);
  await db.end();
}

export async function signUpManager(baseURL: string | undefined, venueId: string) {
  const manager = await signUpOwner(baseURL, `e2e-manager-${randomUUID()}@example.com`);
  const user = (await ok(await manager.api.get('/api/me'))) as { id: string };
  const db = new pg.Client({ connectionString: requiredEnv('DATABASE_URL') });
  await db.connect();
  await db.query("INSERT INTO venue_members (user_id, venue_id, role) VALUES ($1, $2, 'manager')", [user.id, venueId]);
  await db.end();
  return manager;
}

export async function giveManagerAccess(manager: Owner, department: { id: string }, level: 'view' | 'edit') {
  const user = (await ok(await manager.api.get('/api/me'))) as { id: string };
  const db = new pg.Client({ connectionString: requiredEnv('DATABASE_URL') });
  await db.connect();
  await db.query('INSERT INTO department_access (user_id, department_id, level) VALUES ($1, $2, $3)', [
    user.id,
    department.id,
    level,
  ]);
  await db.end();
}

export async function removeManagerAccessTo(manager: Owner, department: { id: string }) {
  const user = (await ok(await manager.api.get('/api/me'))) as { id: string };
  const db = new pg.Client({ connectionString: requiredEnv('DATABASE_URL') });
  await db.connect();
  await db.query('DELETE FROM department_access WHERE user_id = $1 AND department_id = $2', [user.id, department.id]);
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

export async function thisWeekShownTo(page: Page, venueId: string) {
  await page.goto(`/venues/${venueId}/rota`);
  await page.waitForURL(/\/rota\/\d{4}-\d{2}-\d{2}$/);
  const thisWeek = page.url().slice(-10);
  await expect(
    page.getByRole('heading', { name: `Week of ${formatLocalDate(thisWeek, { withYear: true })}` }),
  ).toBeVisible();
  return thisWeek;
}
