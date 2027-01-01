# Six state colours from palette A, never alone, and every pair checked for WCAG AA

The UI was monochrome shadcn, so today, past days, closed days, Unavailable, warnings and confirmations all looked alike. The Owner chose **palette A** from the prototype in #257 (PR #343): soft tints of familiar hues, quiet enough to sit beside the monochrome theme (#347).

**Six semantic colours, three tokens each.** `today` (blue), `past` (neutral grey), `closed` (warm stone), `unavailable` (rose), `warning` (amber) and `success` (emerald). Each has `--x` for the background tint, `--x-foreground` for text and icons on it, and `--x-border` for borders, stripes and rings, following shadcn's naming. They live in `:root` in `apps/web/src/index.css` and reach Tailwind through `@theme inline`, so classes read `bg-today text-today-foreground border-today-border`. The values are Tailwind's own palette colours (for example `blue-100`, `blue-900`, `blue-600` for today), written out as `oklch()` like the rest of the theme.

**Unavailable part of a day gets its own lighter tint.** #202 added `unavailable-part` (rose-50 behind the same rose text and border) so the Rota tells a part-day Unavailable from an all-day one at a glance, with a clock icon and the times as the cue that isn't colour. The contrast test checks it like the others. The token table in [Building UI](../building-ui/looks.md#colour) says when the computer Rota uses it.

**A Shift on the phone has its own pale tint.** #999 added `shift` (a pale teal behind near-black bold times), because `success` made every Shift box as strong as a confirmation. The contrast test checks it like the others.

**Needs cover on the phone is a solid purple.** #1000 added `needs-cover` and `needs-cover-foreground`. A token named `cover` would clash with Tailwind's `bg-cover`, which is `background-size: cover`. The box needed a colour of its own, apart from Unavailable's rose and the errors' red, and the Owner agreed the purple in the phone mock-up. It has no border token: an amber border on it still means a warning. A hand icon and the Shift's accessible name say it without colour.

**A warning on a phone Shift box is an outline alone.** It is the one exception to "a label or an icon" below. The Owner agreed it in #988 (decision 20), because a box holds two icons at most. The box has an outline or it doesn't, which is a cue apart from its colour, and Edit Shift and the accessible name say the warning in words. Amber is hard to see against the Needs cover purple, so that box has a light gap between the two. The contrast test holds the outline to 3:1 on each fill, or on the gap.

**The plus on an empty phone box has one token, `add-mark`.** The Owner asked for a faint plus (#988). It is the lightest neutral that reaches 3:1, the minimum for non-text contrast, on the darkest box it sits on, `closed`. It has no tint or border of its own, so it is a single token. The contrast test checks it on the empty, past and closed boxes, and checks the darker plus of a part-day box on both its halves.

**Two exceptions on the phone Rota.** The Owner agreed the phone mock-up in #988. A closed day greys the box in each cell, not the whole cell. A part-day Unavailable box is split diagonally between the `unavailable` tint and `muted`: it holds only a plus, so there is no text over the gradient for axe to skip, and its shape and accessible name tell it apart from an all-day "Off".

**One exception on the computer Rota, with text over it.** #1414 splits some part-day Unavailable cells diagonally, between the `unavailable` tint and the cell's own background, with the times and sometimes a Shift on top. axe skips text over a gradient, so the contrast test checks the plain text that can sit there. It doesn't check the red badges, **No close time** and **Needs cover**: both use the same colours, which are 4.48:1 on the red tint and 4.28:1 on a closed day, split or not.

**Light mode only, for now.** The Owner decided on 2026-12-05 to leave dark mode for later. There are no `.dark` values for these tokens and no dark-mode switch. The prototype holds a dark set if it is wanted.

**Meaning never depends on colour alone.** Every state these colours mark must also have a label or an icon: "Today" on the day heading, a lock and "Closed" on a closed day, "Unavailable" with its icon. Nothing uses the colours yet; #258 and #202 apply them. Someone who can't tell rose from amber, or who prints the Rota in black and white, loses nothing. The colours only make the state quicker to see.

**Tints are flat colours, with no pattern or gradient, apart from the split cells above.** A closed day is the `closed` tint across its whole column, heading and cells, with a lock and "Closed" in the heading as the signal that isn't colour. #258 first tried a diagonal hatch on closed days. It broke at every cell border, so the lines didn't meet, and axe can't work out text contrast over a background image: it reports "needs review", not a violation, so text on the hatch went unchecked. With a flat tint, axe's `color-contrast` rule checks the cell.

**Every pair meets WCAG AA, and machines check it.**

- Text and icons (`--x-foreground` on `--x`) reach at least 4.5:1.
- Borders (`--x-border`) reach at least 3:1 on their own tint and on the page `--background`, the non-text contrast minimum.
- `apps/web/__test__/theme-contrast.test.ts` reads the tokens from `index.css`, works out each ratio, and fails when an edit breaks one. A dark set is checked by adding `.dark` to its list of token sets.
- The `accessibility` journey runs axe's WCAG 2 A and AA rules, `color-contrast` included, on the Rota, the Staff tab, Settings and `/help`, and fails on any serious or critical violation.

The first axe run found shadcn's destructive badge and button text (`text-destructive` on `bg-destructive/10`) at 4:1, so `--destructive` moved from Tailwind's `red-600` to `red-700`.

**The brand colour is a deep teal, chosen in #504.** `--primary` is `oklch(0.40 0.085 172)` and `--ring` is `oklch(0.58 0.13 170)`, replacing shadcn's near-black. The Owner picked it from the prototype in #522 over an indigo-violet and a warm slate. White text on it reaches 8.35:1 and the ring on the page 3.93:1. `.dark` has a lighter teal (`oklch(0.78 0.12 172)` primary, `oklch(0.65 0.12 170)` ring) so the pair stays above AA if dark mode is added; `theme-contrast.test.ts` checks both sets. It sits close to `success` in hue (172 against 163), so the Confirmed badge uses the `success` tokens, a pale tint with dark green text and a border, where it had been a primary-filled badge: it can't be mistaken for a primary button.

## Considered Options

- **Palette B (teal today, violet Unavailable) or C (solid indigo today):** both passed AA. The Owner preferred A's familiar hues: blue today as in most calendars, rose for Unavailable.
- **Use Tailwind's palette classes directly (`bg-blue-100`):** no new tokens, but every screen would decide again which blue means today, and a later change of palette would mean editing every screen. Rejected for named tokens.
- **Reference Tailwind's variables (`var(--color-blue-100)`) in the tokens:** shorter, but the contrast test would have to resolve Tailwind's palette as well as `index.css`. Rejected for literal `oklch()` values.
- **Check contrast by hand in review:** nothing to build, but a token edit that breaks AA would pass review unnoticed. Rejected for the test and the scan.
