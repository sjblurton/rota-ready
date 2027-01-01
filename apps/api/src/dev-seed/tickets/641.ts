import {
  addDays,
  departmentAccessLevel,
  plan,
  weekStartOf,
  zonedTimeToUtc,
  type StaffMemberDetails,
} from '@rota-ready/shared';
import { MANAGER_EMAIL } from '#src/dev-seed/accounts/seeded-logins.js';
import type { VenueSeed } from '#src/dev-seed/seeder/dev-seeder.js';
import { createDb } from '#src/lib/db.js';

function person(details: Pick<StaffMemberDetails, 'name' | 'roleId' | 'email'>): StaffMemberDetails {
  return { ...details, phone: '07700 900123' };
}

export const seedVenue: VenueSeed = async (seeder, owner, today) => {
  const db = createDb(process.env.DATABASE_URL ?? '');
  const manager = await db.user.findFirstOrThrow({ where: { email: MANAGER_EMAIL } });
  await db.departmentAccess.deleteMany({ where: { userId: manager.id } });
  await db.venueMember.deleteMany({ where: { userId: manager.id } });
  await db.$disconnect();

  const created = await seeder.createVenue(owner, { name: 'The Plough', timeZone: 'Europe/London' });
  const venue = await seeder.putOnPlan(created, plan.pro);
  const first = await seeder.firstDepartmentOf(venue);
  await seeder.updateDepartment(first, { name: 'Kitchen' });
  const kitchen = { ...first, name: 'Kitchen' };
  const bar = await seeder.addDepartment(venue, { name: 'Bar' });
  const chef = await seeder.addRole(venue, { name: 'Chef', departmentId: kitchen.id });
  await seeder.addRole(venue, { name: 'Pot Wash', departmentId: kitchen.id });
  const barStaff = await seeder.addRole(venue, { name: 'Bar Staff', departmentId: bar.id });

  const priya = await seeder.addStaffMember(
    venue,
    person({ name: 'Priya Shah', roleId: chef.id, email: 'priya@example.com' }),
  );
  await seeder.addStaffMember(venue, person({ name: 'Marta Nowak', roleId: chef.id, email: null }));
  const tom = await seeder.addStaffMember(
    venue,
    person({ name: 'Tom Okafor', roleId: barStaff.id, email: 'tom@example.com' }),
  );
  await seeder.setRoles(priya, { roleIds: [chef.id, barStaff.id], usualRoleId: chef.id });

  const nextWeek = addDays(weekStartOf(new Date(`${today}T12:00:00Z`), venue.timeZone), 7);
  seeder.setClock(new Date(`${today}T12:00:00Z`));
  const tuesday = addDays(nextWeek, 1);
  for (const staffMember of [priya, tom]) {
    await seeder.addShift(venue, nextWeek, {
      staffMemberId: staffMember.id,
      startsAt: zonedTimeToUtc({ localDate: tuesday, time: '17:00', timeZone: venue.timeZone }).toISOString(),
      endsAt: zonedTimeToUtc({ localDate: tuesday, time: '22:00', timeZone: venue.timeZone }).toISOString(),
      untilClose: false,
      roleId: barStaff.id,
      notes: null,
    });
  }

  await seeder.addManager(venue, { id: manager.id, email: MANAGER_EMAIL });
  await seeder.giveDepartmentAccess({ id: manager.id, email: MANAGER_EMAIL }, kitchen, departmentAccessLevel.edit);
  await seeder.giveDepartmentAccess({ id: manager.id, email: MANAGER_EMAIL }, bar, departmentAccessLevel.view);
};
