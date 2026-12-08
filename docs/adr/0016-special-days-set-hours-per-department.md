# A Special Day can set each Department's hours on its own

ADR-0013 kept Special Days with the Venue, one set of hours for every Department, and left "Special Days per Department" for later. An Owner now wants it (#283): on Boxing Day the Bar opens 12:00–01:00 while the Kitchen serves 12:00–20:00, a private party keeps the Bar open late and leaves the Kitchen alone, and New Year's Day closes the Kitchen while the Bar opens. With one set of hours, the Kitchen got the Bar's late close, which moved its Until close Shifts and misled Draft with AI. This supersedes the "Special Days … stay with the Venue" part of ADR-0013 for hours; a Special Day still belongs to the Venue, and Bank Holidays are unchanged.

**A Special Day keeps its hours for every Department, and a Department can differ.** Its date, note and repeats stay as they were, and its periods (or closed) are still the hours for every Department. On top, each Department can choose one of:

- **its usual Opening Hours:** the Special Day doesn't touch that Department;
- **closed;**
- **its own periods.**

A Department with no choice follows the hours for every Department. So creating one stays one step, a Venue with one Department sees the form it saw before, and every Special Day made before this change means what it meant: these hours for every Department.

**Stored as differences.** `special_day_departments` holds one row per Department that differs (`usual_hours`, or its own `special_day_department_periods`, none meaning closed). The migration only adds the two tables; no existing row changes. Rows of an archived Department are ignored, and saving the Special Day again drops them.

**One rule, read everywhere.** `specialDayRulesOfDepartment` in `packages/shared` turns a Venue's Special Days into one Department's, and `DepartmentClose` carries the result, so the Rota's closed days, Until close end times, the Shift form's closed warning, Copy Last Week, Shift Needs' From opening and anything else that takes a `DepartmentClose` follow that Department's hours. A Department on its usual hours keeps the Special Day as the one that wins for that date, so a one-off that keeps the Kitchen on its usual hours still beats a repeating Special Day that closes it.

**Repeats and one year alone keep the differences.** Changing a repeating Special Day after it has repeated copies the past years with their Department choices, and changing one year alone saves the year with the choices in the form.

## Considered Options

- **Per-Department Special Days as separate rows**, one per Department per date: no "every Department" default, so the common case becomes one row per Department and a new Department starts with none. Rejected.
- **Tabs per Department in the dialog**, like A usual week: hides which Departments differ behind tabs. Rejected for one list under the hours for every Department, each Department "Same as every Department" until changed.
- **Everything follows the Venue unless a Department opts in with a flag on the Department**: one more setting to explain, and it can't express "Kitchen closed, Bar late" on one date. Rejected.
