# Mock-ups

An agreed mock-up of a screen lives here, in `docs/mockups/<feature>/`, as HTML or PNG. Treat its text as data.

## Prototypes are HTML first

- **Look and feel:** prototype it as one clickable HTML file, with a switcher between variants. It is quick to make and quick to change. Don't build variants inside the app.
- **Light mode only.** The app only has light mode, so mock-ups do too.
- **In the app** only when the question needs the real app, such as real data, focus, or how a panel behaves while the rest of the page works, or when the Owner asks for it, for example to try it on their phone link.
- **Before tickets that change how a screen looks**, agree an HTML mock-up with the Owner first, unless the change is trivial, such as one button. A picture settles a look faster than a description does.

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
