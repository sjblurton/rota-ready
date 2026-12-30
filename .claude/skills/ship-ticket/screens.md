# A ticket that changes what a user sees

## While building

- **Extend the dev seed** when the PR adds or changes something a user can see: `apps/api/src/ready-made-venue/red-lion.ts`, through the app's services, so the Owner sees it after `pnpm dev:seed` on this branch. Check it in its area's dev-seed test file (`.claude/skills/scenario-tests/api.md`, *Dev-seed tests*). When the shared Venue can't hold the state the PR needs, add a ticket seed (`docs/developing/reseed-the-venue.md`, *Add a Venue for one ticket*). Delete it from the branch before the PR leaves draft, and under *Test it yourself* give the command that brings it back.
- **Key screens** (`docs/testing-and-ci.md`, **Key screens**): CI takes the PNGs and commits them to your PR branch, so don't rewrite them here. Add a `toHaveScreenshot('<screen>.png')` step to `e2e/key-screens.screens.ts` for a new screen a reviewer should see, and fix any step that uses a button or heading you renamed. Read the PNGs CI changes under **Files changed**, like any other change.
- **README images:** when a screen in `docs/images/` changes, run `pnpm in-turn pnpm screenshots` and commit the retaken images in the same PR.

## Look at the screens

Run the journey files you add or change, and one existing file for each changed screen they don't show, with `E2E_SCREENSHOTS=<scratchpad>/<issue>/shots`. It saves a full-page screenshot after every step, named `<journey>-<line>-chromium-<step title>.png`. Read the screenshot of every step that shows a changed screen, and fix anything a person would notice in the browser: squashed or overflowing layout, missing labels or empty states, defaults that make them do extra work.

A full-page screenshot shrinks a misaligned stripe to a few pixels, so also take a **close-up** of each component you changed. In the journey step that shows it, call `screenshotCloseUp(<locator>, { name: '<name>', browserName, testInfo })` from `e2e/journey-page.ts` at the moment it shows, such as an open Date Picker mid-step or the Rota grid with a closed day. It saves the element alone, with `-close-up-<name>` on the file name, and does nothing without `E2E_SCREENSHOTS`, so keep the call. Read each close-up and check that:

- edges and patterns line up across cells and rows
- every piece of text shows in full, clear of other elements
- its colours follow the Colour section of `docs/building-ui.md`

## In the PR body

A PR that changes what a screen looks like carries its screenshot under *Pictures*, before and after when there was a before (`rota-pr`, **Pictures**, says how to upload). A design check has its own layout (`docs/mockups/README.md`).

Done when the design check's screens are compared and every changed screen and close-up passes the checks above.
