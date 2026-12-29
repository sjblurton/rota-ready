# The staff app's service worker

A service worker is a script the phone keeps. It lets the staff app open with no signal. Only `/s/…` and `/my-shifts/…` have it. It never handles `/api`, and it isn't registered for an Owner's or a Manager's pages.

## Removing it from every phone

Use this when phones show the staff app broken, blank or stuck on an old version, and a normal fix hasn't cured it.

1. In Render, open the **`rota-ready` static site** (the web app, not the API) and go to **Environment**.
2. Add `STAFF_APP_WORKER` with the value `remove`, and save.
3. **Manual Deploy**, then **Deploy latest commit**.
4. Check: `https://rota-ready.onrender.com/sw.js` now has `removeEverything` in it.

Each phone removes its worker the next time it opens the app with a signal. The app then works as before, without the offline copy. Once the cause is fixed and released, delete the variable and deploy again.

**Don't just revert the code that added the worker.** With no `sw.js`, the address answers with the app's HTML page, the phone rejects that as an update, and the old worker stays.

If Render can't be reached, a person can clear one phone by hand: Android Chrome, **⋮**, **Settings**, **Site settings**, **All sites**, `rota-ready.onrender.com`, **Delete and reset**. They then open their Staff Link again.

## How a release reaches a phone

The worker follows the browser's own rule: a new one installs beside the old one and starts once every page the old one serves is closed. Nothing on the page reloads it or tells the new worker to hurry.

- **Opening a page** asks the network first, so an app opened with a signal is on the newest release, whichever worker is running and also when a new worker fails to install. The stored page is used when the network fails or answers with a server error, or when the new page and the files it needs to start take over 3 seconds. Those files keep downloading, so the next opening has them.
- **With no signal** the app opens on the release its worker stored. While a newer worker is still waiting, that is the older one, even if the newer page has been shown since. Closing the app and opening it again moves to the newer one.
- **An app left open** stays on the release it loaded until it is reloaded or closed, however many releases pass. Its requests still reach the newest API, which is why API changes must work with the release before.
- **Don't add `skipWaiting` or `clients.claim`** to the worker. Taking over while a page is loading makes its scripts fail, which leaves it blank. The removal worker above does skip waiting, because it is for phones that are already broken.
- **The stored files** of earlier releases are deleted when a new worker starts. A failed install deletes nothing, so it can't take the running release's files with it.

## What the phone keeps

| Where | What |
| --- | --- |
| Cache Storage, `rota-ready-staff:…` | The app's page and the files the staff pages need. No Shifts, no Staff Link |
| localStorage, `rota-ready:staff-shifts:<Staff Member id>` | The Staff Member's Shifts as they last loaded, and when |
| localStorage, `rota-ready:staff-app-token:<Staff Member id>` | The Staff Link's token, as before |

The stored Shifts are deleted when the API answers `not_found` for the Staff Link, which it does once the link is replaced or the person archived. A server error, a timeout or no signal deletes nothing. Only an answer from the API writes them: the Staff Link page itself, or a Shift it has just said it saved.

The page says when the Shifts were last updated if the API hasn't confirmed them since the page was opened, brought into view, reconnected or told a Shift had changed. It waits 3 seconds for the answer first, and says it at once while offline. `utils/shifts-doubt` in the staff-links feature holds that rule.

## Testing

The `apps/web/e2e/staff-app-offline*.e2e.ts` journeys run only against the production builds: `pnpm build`, then `E2E_BUILDS=true`. Every other journey blocks service workers (`apps/web/playwright.config.ts`).
