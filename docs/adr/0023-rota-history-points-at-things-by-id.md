# Rota History points at Staff Members, Roles and Shifts by ID, with no foreign keys

Decided in the Managers grilling on 2026-12-18, built in #638.

Rota History has to be in place before the first Manager joins, because missing history can't be filled in later. Each entry holds the User, the time, the Rota and, for a Shift, a snapshot of its Staff Member, Role, start, end and notes before and after.

## The decision

1. **Its own table, written in the same transaction as the change.** A refused or failed change saves no entry, and a saved change always has one. It sits beside the usage records (ADR-0022), not in them, because those hold no Shift details on purpose.
2. **Entries point at the Shift, Staff Member and Role by ID, with no foreign key, and hold no name of their own.** A Shift can be deleted from the database, and a Role can be merged away. A foreign key would either block that or delete the history with it. The later screen looks names up, and shows "removed" for an ID that no longer exists. A rename shows the new name. This does not make the history free of names: the notes (point 5) are free text and can name a person. A deletion request about a person therefore needs one manual step: the Operator searches every `notes` value in that Venue's `rota_history` `before` and `after`, at any depth, for the person's name and blanks the matches, since nothing in the app does it. Some entries hold a list of Shifts, each with its own notes: `row_removed` and `shifts_cleared` in `before.shifts`, and `copied_last_week` in `after.shifts`. Archiving a Staff Member deletes nothing, so their ID stays in the history, and the later screen shows their name while the Staff Member exists.
3. **The User and the Venue are foreign keys.** Deleting a User sets the entry's User to null, as usage records do. Deleting a Venue deletes its entries.
4. **Kept for 12 months,** deleted as new entries are saved, a small batch at a time, as ADR-0022 does. The period is one setting in `packages/shared`.
5. **Notes are copied.** They are free text the Owner typed, and "what it said before and after" is only complete with them. They stay as typed for 12 months, names included, and the privacy page says so.

6. **Every row added is shown, except the starting rows.** A write that adds someone to a Week (Add row, or a Shift, Copy Last Week or Draft with AI for someone not on it) saves a `row_added` entry, or lists the Staff Member IDs in a Copy Last Week or Discard Changes entry. A Rota's starting rows, saved the first time anything writes to the Week (#656), get no entry: the Week starts with them by rule, nobody added them, and the rule can be worked out from the earlier Week. A later `row_removed` for one of them is explained by the Week's rule, not by an earlier entry.
7. **Copy Last Week entries carry the new Shifts' IDs,** so a later edit or delete entry can be traced back to the copy.

## Considered options

- **Foreign keys with `ON DELETE SET NULL`:** the entry would survive but lose which Staff Member or Role it was about, which is the point of the record.
- **Copying names into the entry:** readable after a delete or a merge, but keeps a person's name for 12 months after they asked for it to go, and a rename would show two names for one person.
- **Leaving the notes out:** removes the name risk, but the ticket asks for a Shift's notes before and after.
- **One column per Shift field, before and after:** typed, but twelve columns for one kind of entry. A JSON snapshot holds the same, and the other kinds of entry (Copy Last Week, Remove row) need a different shape.
