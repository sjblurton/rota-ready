# Dialog and sheet parts get their look from bricks

Decided with the Owner in a grilling on 2026-12-23 (#980), starting from their comment on the side sheet's footer in #972. About 24 dialogs had copied `break-words` onto the description, and `DialogContent` styled its header, title and footer through `**:data-[slot=…]` selectors.

## Decisions

1. **shadcn's files stay as the CLI writes them**, so an upgrade is a clean diff. We add no variants inside them.
2. **A shadcn part that needs a look gets a brick** in its own folder under `src/components/`, with the part's name. It takes every prop of the part except `className` (`Omit<ComponentProps<typeof Part>, 'className'>`), spreads them onto the part and adds its own classes. It is open for behaviour and closed for looks. It depends on the part's props and never on its markup.
3. **A part with more than one look gets a named prop**, such as `DialogContent`'s `size` or `DialogFooter`'s `layout`.
4. **No container styles its parts** through `**:data-[slot=…]` selectors. Each part's brick carries its own phone and computer look.
5. **Lint bans importing a replaced part from shadcn and passing `className` to a brick**, one family at a time. The dialog and sheet family is first.

The bricks that already had their own names, `SideSheetContent` and `SideSheetFooter`, keep them.

`DialogContent` on a phone still has to stretch whatever wraps the footer, usually a `<form>`, to the height of the screen. It finds that wrapper by `data-dialog-footer`, an attribute our `DialogFooter` sets, so shadcn's markup doesn't come into it.

## Considered Options

- **Editing shadcn's files, or adding variants in them.** Every upgrade then has to be compared with our changes by hand.
- **Styling from the container with `**:data-[slot=…]` selectors.** The class strings are hard to read, and they break when shadcn renames a slot or moves an element.
- **Global CSS on `data-slot`.** It sits outside Tailwind, and a single use can't opt out.
