# Looks

For anyone changing a `className`, colour or size: how to name looks, and which sizes and colours to use. Part of [Building UI](../building-ui.md).

## Looks by state

A component's look often depends on what is true of the thing it shows. One either/or on an element stays inline: `isMidnight ? 'w-0.5' : 'w-px'`, or `isClosed && 'day-closed'`. A second condition means the states need names, and `code-style/one-class-condition` fails a `className` or `cn()` with two or more.

Which tool names them depends on how the states relate.

**One state at a time.** A box is closed, off, past or free, never two of them. Keep the classes in a plain object, and let a small function pick the key, as `phone-add-shift-trigger.tsx` does. Type the function's result `keyof typeof boxClassNames` (or the object with `satisfies Record<State, string>`), so a state missing from the object fails typecheck.

**Several facts that affect each other.** A phone Shift box can be closed, need cover, be drafted and carry a warning, in combination. Write a layered `cva`, as `phone-shift-button.tsx` does:

- The ordinary look is the base, and each fact is one true/false variant.
- Where two variants set the same thing, the later one wins, so their order is their priority.
- `compoundVariants` is only for a look that belongs to a combination and to none of its facts alone.
- The result goes through `cn`, which drops the class underneath.
- A custom colour's name must not match a Tailwind class. `bg-cover` is `background-size`, so a colour named `cover` was lost.

**The same question on several elements.** Ask it once, and pick one object that holds the classes and named props for each element, as `department-hours-fields.tsx` and `utils/radio-question-looks/` in Special Days do. Lint doesn't check this one, so review does.

**Write class names out in full.** Never build one from pieces such as `` `bg-${tone}` ``: Tailwind reads the source as text and won't generate it.

## Text size and sizes

Text, heights, widths, padding, gaps, borders and corners use Tailwind's named and normal sizes, never a size in brackets. Round a mock-up's size to the nearest one; a pixel or two of difference is expected. A `calc()`, `min()` or `max()` sum that needs the screen's size, the safe area or half a gap is fine, and so is a breakpoint such as `min-[390px]:`. `text-shift-box` is our own, only for the text inside a phone Shift box, and only works inside an `@container`.

## Colour

The theme has nine state colours (ADR-0014). Each has three tokens: `--x` for the background tint, `--x-foreground` for text and icons on it, and `--x-border` for borders, stripes and rings. Use them through Tailwind classes, such as `bg-today text-today-foreground border-today-border`.

| Token | Use it for |
|---|---|
| `today` | Today on the Rota, and today's weekday in a usual week |
| `past` | Days before today, and Shifts that have started |
| `closed` | A closed day: outside Opening Hours, or a closed Special Day |
| `unavailable` | A Staff Member's Unavailable day: all day on the Rota, their dates elsewhere, and the red half of a split part-day |
| `unavailable-part` | A day on the computer Rota where a Shift that starts that day overlaps the Staff Member's part-day Unavailable |
| `warning` | Something to check before Publishing, such as a Shift on an Unavailable date |
| `success` | A good outcome, such as a confirmed Shift |
| `shift` | A Shift box on the phone Rota, pale enough for bold black times |
| `info` | Something worth knowing that needs no action, such as the Bank Holidays in a Week |

An unticked checkbox or radio button has a `control-border` edge, at 3:1 or more on the page, a card and every tint. `index.css` gives it to the two parts by their `data-slot`, because shadcn draws them with `border-input`, which the text fields keep: a field's label shows where it is.

Errors and destructive actions keep shadcn's `destructive` token. `add-mark` is the faint plus on an empty, past or closed box of the phone Rota, a single token at 3:1 or more. `needs-cover` is a Shift that needs cover on the phone Rota: a solid purple box, so it is never taken for Unavailable, with `needs-cover-foreground` on it and no border of its own (#1000).

- **Never colour alone.** Every state also shows a label or an icon, so it reads the same to someone who can't tell the colours apart, or on a black-and-white printout. The one agreed exception is a warning on a phone Shift box (#988, decision 20): an amber outline with no triangle, with a light gap inside it on a purple Needs cover box. The words are in Edit Shift and in the box's accessible name.
- **Tints are flat.** Use `bg-x`, never a hatch, stripes or a gradient behind cells or text. A pattern breaks at each cell border, and axe skips text contrast over a background image, so the `accessibility` journey would no longer check it. A state that marks a column, such as a closed day, tints the heading and every cell of the column, and its heading carries the label and icon. On the phone Rota the box in a cell carries a closed day instead of the cell, and a part-day Unavailable box is split diagonally (#999). The computer Rota splits some part-day cells the same way (#1414). [ADR-0014](../adr/0014-colour-palette-a-with-aa-contrast-checked-by-machines.md) lists these exceptions.
- **Text on a tint uses its own foreground**, `text-x-foreground` on `bg-x`, never `text-muted-foreground` or another state's colour.
- **Don't use Tailwind's palette classes** (`bg-blue-100`) in product code. If no token fits, add one to `index.css` with all three parts.
- **Light mode only.** The tokens are in `:root` only; dark mode will be decided later. When it is, add the `.dark` values and list `.dark` in the contrast test's token sets (`apps/web/__test__/theme-contrast.test.ts`).
