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
- A custom colour's name must not match a Tailwind class. A colour named `cover` was lost to `bg-cover`.

**The same question on several elements.** Ask it once, and pick one object that holds the classes and named props for each element, as `department-hours-fields.tsx` and `utils/radio-question-looks/` in Special Days do. Lint doesn't check this one, so review does.

**Write class names out in full.** Never build one from pieces such as `` `bg-${tone}` ``: Tailwind reads the source as text and won't generate it.

## Text size and sizes

Use Tailwind's named and normal sizes, never one in brackets. Round a mock-up's size to the nearest: a pixel or two out is fine.

- **Brackets are fine** for a breakpoint, or a `calc()`, `min()` or `max()` needing the screen's size, safe area or half a gap.
- **`text-shift-box`** is our own, for text in a narrow Shift box. It needs an `@container`.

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

Outside the nine:

- **`destructive`:** errors and destructive actions.
- **`add-mark`:** the faint plus on an empty, past or closed box of the phone Rota.
- **`needs-cover`:** the solid purple box of a Shift needing cover on the phone Rota, with `needs-cover-foreground` on it.
- **`control-border`:** the edge of an unticked checkbox or radio button, already set in `index.css`.

For every state:

- **Never colour alone.** Every state also shows a label or an icon. [ADR-0014](../adr/0014-colour-palette-a-with-aa-contrast-checked-by-machines.md) has the one exception.
- **Tints are flat.** Use `bg-x`, never a hatch, stripes or a gradient. ADR-0014 has the exceptions.
- **Text on a tint** uses `text-x-foreground`, never `text-muted-foreground` or another state's colour.
- **No Tailwind palette classes** (`bg-blue-100`) in product code. If no token fits, add one to `index.css` with all three parts.
- **Light mode only.** Dark mode would add `.dark` values, also listed in `theme-contrast.test.ts`.
