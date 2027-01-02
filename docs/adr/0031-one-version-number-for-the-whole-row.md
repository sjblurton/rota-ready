# One version number for the whole row

Each thing people edit in a form gets at most one `version` number, on its row, never one per field. A Shift and a Staff Member have one. A table gets it when a ticket first needs it, and a table nobody edits in a form doesn't get one.

Every change to what a form saves raises the number. A form sends the number it opened with, and the API refuses the save when the row has moved on. The web app then reads the row again. If the row already holds what was being saved, either kind of form treats it as saved and says nothing. Otherwise a Shift form says the Shift has changed and doesn't save again, and a Staff Member form goes by what changed:

- The part this form edits has changed: it says what is different now and keeps what was typed.
- Only another part changed: it saves again with the new number and says nothing, because nothing is lost. It does this once, and says the save failed if that is refused too.

Forms that edit parts of one row, such as a Staff Member's details, Roles, hours and note, each save to their own address and send only their own part. A body with no `version` still saves, so a web app opened before a deploy keeps working.

## Considered Options

- **A number for each field or part:** the API alone could tell which part changed, but every new field needs another column, and another place that has to raise it.
- **Send what was seen and compare it on the server:** no column, but every request carries the old values and every endpoint compares them its own way.
