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

- **Opening a page** asks the network first, so an app opened with a signal is on the newest release, also when its worker fails to install. The stored page is used when the network fails or answers with a server error, or when the new page and the files it needs to start take over 3 seconds. Those files keep downloading, so the next opening has them.
- **An app left open** looks for a new release each time it comes back into view. The new worker waits. The next time the app is put away, the page lets it take over and reloads, unless something typed is still on screen, an answer is still being sent, or a save failed while nobody was looking. Closing the app also lets it take over.
- **The new worker never takes over by itself** while a page is open. Taking over while a page is loading makes its scripts fail, which leaves it blank, so don't add `skipWaiting` to the worker's install. The removal worker above does skip waiting, because it is for phones that are already broken.
- **The stored files** of the release before are deleted when the new worker takes over.

## What the phone keeps

| Where | What |
| --- | --- |
| Cache Storage, `rota-ready-staff:…` | The app's page and the files the staff pages need. No Shifts, no Staff Link |
| localStorage, `rota-ready:staff-shifts:<Staff Member id>` | The Staff Member's Shifts as they last loaded, and when |
| localStorage, `rota-ready:staff-app-token:<Staff Member id>` | The Staff Link's token, as before |

The stored Shifts are deleted when the API answers `not_found` for the Staff Link, which it does once the link is replaced or the person archived. A server error, a timeout or no signal deletes nothing. Only an answer from the API writes them: the Staff Link page itself, or a Shift it has just said it saved.

## Testing

`apps/web/e2e/staff-app-offline.e2e.ts` runs only against the production builds: `pnpm build`, then `E2E_BUILDS=true`. Every other journey blocks service workers (`apps/web/playwright.config.ts`).
