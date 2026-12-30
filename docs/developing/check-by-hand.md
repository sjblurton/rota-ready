# Check the app by hand

This page is for developers who want to see what Rota Ready does at its edges: its emails, its Plans, a lost connection, untranslated text and the Operator page. Start with the app [running and signed in](run-it-yourself.md).

## Read the emails

Every email sent on your computer lands in a test inbox at http://127.0.0.1:54324. That covers sign-up and password emails, and the app's own emails to Staff Members.

To see a Staff Link email, the one that gives a Staff Member their own page of Shifts:

1. Sign in as `dev@seeded.com`.
2. Choose **Next Week** twice, to reach the Draft.
3. Choose **Publish**, then **Publish** again.
4. Open the inbox.

## Put a Venue on Pro

The Red Lion is on the Preview Plan, so it already sends those emails. A Venue you signed up yourself is on Free, which sends Staff Members nothing. Nobody can choose a Plan in the app yet, so change it in the database:

1. Copy the Venue's id from the app's address, after `/venues/`.
2. Open http://127.0.0.1:54323, a tool for looking at your local database, and choose **SQL Editor**.
3. Run this with your id:

   ```sql
   UPDATE venues SET plan = 'pro' WHERE id = '<venue-id>';
   ```

To go back, run it again with `'free'`.

## Stop the API

The API is the server behind the app. To stop it on its own, start the two parts in separate terminals instead of `pnpm dev`:

```sh
pnpm --filter @rota-ready/api dev
```

```sh
pnpm --filter @rota-ready/web dev
```

1. Stop the first one, then use the app. A banner says **Can't reach Rota Ready. Trying again…**
2. Start it again. The page reloads its data and says **Back online**.

To see what being offline looks like, switch your browser to offline in its developer tools. The banner says **You're offline**.

## Find untranslated text

Open http://localhost:5173/?lng=pseudo. The app's own wording shows in a made-up form, so any of it that still reads as English has been left out of the translation files. Formatted dates, such as those on the Rota, stay in British English. Day names that come from the translation files, such as those on Opening Hours, change like the rest. Names of Venues, Departments, Roles and Staff Members stay as they were typed.

## See the Operator page

[The Operator page](../adr/0022-usage-and-errors-recorded-in-our-own-postgres.md), `/operator`, is for the [Operator](../../GLOSSARY.md#people-and-places). It shows how the app is used and the errors people hit.

1. In `.env`, set `OPERATOR_EMAILS=dev@seeded.com`.
2. Stop the app, then run `pnpm dev:seed`. It adds made-up usage records and errors and starts the app.
3. Sign in as `dev@seeded.com` and open http://localhost:5173/operator. Anyone else gets "not found" (a 404).
