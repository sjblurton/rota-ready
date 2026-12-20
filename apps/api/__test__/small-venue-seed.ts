import type { VenueSeed } from '#src/dev-seed/seeder/dev-seeder.js';

export const seedSmallVenue: VenueSeed = async (seeder, owner, today) => {
  seeder.setClock(new Date(`${today}T10:00:00.000Z`));
  const venue = await seeder.createVenue(owner, { name: 'The Red Lion', timeZone: 'Europe/London' });
  const kitchen = await seeder.firstDepartmentOf(venue);
  const chef = await seeder.addRole(venue, { name: 'Chef', departmentId: kitchen.id });
  await seeder.addStaffMember(venue, { name: 'Sam Jones', email: 'sam@example.com', phone: null, roleId: chef.id });
};
