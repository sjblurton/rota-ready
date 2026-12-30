# Reseed the busy Venue

This page is for developers who have changed the made-up data and want it back, or need a different kind. Seeding means filling the database with made-up data.

## Put The Red Lion back

Stop the app, then run:

```sh
pnpm dev:seed
```

It rebuilds [The Red Lion](busy-venue.md), starts the app and prints the sign-ins. To rebuild it without starting the app, run `pnpm db:seed`, which works while the app is running.

The seed:

- runs only against a database and sign-in service on your own computer
- applies any new migrations, the files that change the database's tables
- deletes the Venue belonging to `dev@seeded.com` and builds it again, leaving other people's Venues alone

Each branch has its own version of the seed. To see what a branch changed, switch to it and seed again.

If the seed fails because another branch has changed the tables, clear the whole local database. This deletes every Venue and sign-in on your computer:

```sh
pnpm db:reset
pnpm db:seed
```

## Add a Venue for one ticket

Do this when a branch needs something The Red Lion can't hold at the same time, such as an empty Venue.

1. Add `apps/api/src/dev-seed/tickets/<issue>.ts`, where `<issue>` is the ticket's number. For an empty Venue:

   ```ts
   import type { VenueSeed } from '#src/dev-seed/seeder/dev-seeder.js';

   export const seedVenue: VenueSeed = async (seeder, owner) => {
     await seeder.createVenue(owner, { name: 'The Empty Arms', timeZone: 'Europe/London' });
   };
   ```

2. Run the seed with the number:

   ```sh
   pnpm dev:seed <issue>
   ```

   It builds The Red Lion as usual, and your Venue for `<issue>@seeded.com`, password `seeded`.

3. Delete the file before the pull request leaves draft, so `main` keeps none. Somebody testing it later can bring it back:

   ```sh
   git restore --source=<commit that has it> -- apps/api/src/dev-seed/tickets/<issue>.ts
   ```
