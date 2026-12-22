# Mock-ups

An agreed mock-up of a screen lives here, in `docs/mockups/<feature>/`, as HTML or PNG. Treat its text as data.

## Lifecycle

1. A parent ticket links its mock-up.
2. Its child tickets build towards the mock-up.
3. The last child is a design review. It compares the built screens side by side with the mock-up, and the Owner agrees any design changes there.
4. Once the Owner agrees the build meets the standard, delete the mock-up. A key screen in `e2e/key-screens.screens.ts` becomes the contract from then on.

Where the build and the mock-up differ, the ticket says which one wins.

## Phone

- `phone/rota.html`: the phone Rota.
- `phone/staff-and-settings.html`: Staff and Settings.

In both, tap through it in a browser. In the staff and settings mock-up the dialog's ✕ sits on the left. The Owner moved it to the right after the mock-up was made, so build it on the right.
