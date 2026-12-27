# A Venue is split into Departments, each with its own Rota, and every Venue has at least one

Rota Ready assumed one Rota per Venue per Week. Real venues are run in parts: the head chef does the kitchen Rota, someone else does the bar, and they publish at different times. So a Venue now has one or more **Departments** (#270). Each Role belongs to exactly one Department, each Department has its own Rota each Week with its own Draft/Published, Publish, Copy Last Week and Send Updates, and its own Opening Hours and Close-down Time. Staff Members stay with the Venue and work in any Department whose Roles they work.

**Every Venue always has at least one Department.** The migration gives each Venue one called "Main", holding all its Roles, Shifts and Rotas, and a new Venue starts with one. While a Venue has only one Department the app shows no Departments at all, so small venues see nothing new. There is one model and one code path, not "the Venue's Rota" beside "a Department's Rota".

**A Shift records its Department.** It's set from the Shift's Role when the Shift is made, and doesn't follow the Role if the Role later moves, so Published Rotas and Send Updates never shift under anyone.

**A Rota lists its Staff Members as Rota Rows**, instead of every Staff Member at the Venue being a row. A Week's Rota starts with the previous Week's Rota Rows, Copy Last Week copies them and also lists everyone else who works one of the Department's Roles (#1187), so nobody removed for a holiday stays missing, and adding a Shift adds the row. The migration gives each existing Week a row for everyone with a Shift in it, and the current and future Weeks a row for every Staff Member who isn't archived, so the grid looks the same the day after.

**What stays with the Venue:** Special Days and Bank Holidays (closed on Christmas Day means closed everywhere), Staff Members, the Plan, and Free's 15 Staff Members, each counted once whatever Departments they work in. Departments are on every Plan.

**Checks about a person cross Departments.** Overlapping Shifts are refused across every Department, as within one Rota before. Rest, Maximum Hours and Unavailable warnings count Shifts in every Department, Drafts included. Messages name the other Department and its times and nothing else from its Rota, so a Manager scoped to other Departments learns only what they need.

**Who sees what:** the Owner sees every Department and alone adds, renames or archives them. A Manager (Pro, #152) edits the Departments the Owner gives them. Draft with AI drafts one Department, planning around each person's Shifts in the others; "Draft all Departments" is for someone who can edit them all.

## Considered Options

- **Departments optional, Roles allowed outside one:** no migration for small venues, but every Rota, Shift and setting would have two shapes. Rejected for "always at least one, hidden while there's one".
- **One Venue-wide Rota grouped by Department, Publish still all-or-nothing:** simpler, but the kitchen still couldn't Publish without the bar, which is the problem. Rejected.
- **A Role shared by several Departments:** saves a duplicate "Runner", but then a Shift's Role no longer says which Rota it's on, and someone has to choose every time. Rejected; a Venue makes "Restaurant Runner" and "Bar Runner".
- **Rows from Roles (everyone who can work a Department's Roles):** nothing to add by hand, but cross-trained staff fill every grid with empty rows. Rejected for Rota Rows that carry over. Copy Last Week is the exception (#1187): there an empty row is easier to remove than a missing person is to notice.
- **Moving a Role moves its existing Shifts:** keeps Departments tidy, but would move Published Shifts between Rotas with different Published and notified states. Rejected.
- **Special Days per Department:** a late private party in the bar only. Left for later if anyone asks; for now a Special Day applies to every Department. Superseded by ADR-0016: a Special Day can now set each Department's hours.
