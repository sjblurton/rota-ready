# packages/shared/src is grouped by subject, with each unit test beside its file

Decided with the Owner in #773 on 2026-12-20. It follows ADR-0024 for unit tests: a test sits beside the one file it is named for.

On 20 December 2026, `packages/shared/src/` held 33 code files and 12 tests side by side, with nothing to say which belonged together. Someone looking for the Special Day rules had to know that the file was `special-day-rule.ts`.

```
packages/shared/src/
  index.ts       the package's one entry file
  time/          date-time, week, wall-clock-time
  venue/         venue, plan, department, role, opening-hours, special-day, special-day-rule, bank-holiday
  staff/         staff-member, unavailable-date, unavailable-every-week, unavailable-clash
  rota/          shift, shift-need, shift-need-match, shift-rules, rest, maximum-hours, draft, staff-link, rota-view, rota-history
  account/       user, manager, operator
  system/        api-error, error-record, validation, health, usage
```

## The rules

1. **Only `index.ts` sits directly in `src/`.** Every other file goes in the folder for its subject. `code-style/shared-source-layout` reports a file directly in `src/`, and one in a folder not listed above or in a folder inside a listed one. A new subject folder is added to the list in the rule too.
2. **A unit test sits beside the file it is named for.** The name before the first dot says which file that is, so `shift.until-close.test.ts` tests `shift.ts`, and one code file can have several test files. The same rule reports a test beside the wrong file, and names the folder it belongs in, or says that no file has that name. This package has only unit tests, so it has no `__test__/` folders.
3. **Files are grouped by subject, not by kind.** A change to one subject usually touches its schema and its rules, so they stay in one folder.
4. **The package exports the same names.** `index.ts` re-exports from the folders, and no import in `apps/` changes. Files keep their names.

## What this changes

Nothing in ADR-0004's description of the package. ADR-0024's `code-style/test-placement` covers `apps/api` only, and the new rule reuses its test-name check for this package.

## Rollout

The first pull request moved the files. `until-close.test.ts` tested code that was still in `shift.ts`, so it became `shift.until-close.test.ts` for the time being. The second pull request split `shift.ts`, which held 541 lines and the Rota schema where nobody would look for it, into files in `rota/`:

| File | Holds |
| --- | --- |
| `shift.ts` | what a Shift is, and the times a response carries |
| `shift-times.ts` | start and end times, closing times and Until Close |
| `shift-form.ts` | the checks on the Shift form and the Shift request |
| `rota.ts` | the Rota, its rows, its status and its week paths |
| `notify-staff.ts` | the results of Publish and Send Updates |
| `department-closes.ts` | the shape of a Department's closing times in a Rota |

`department-closes.ts` is not re-exported by `index.ts`: `shift-times.ts` and `rota.ts` share it, and the package exports the same names as before. The tests split to match, and `shift.until-close.test.ts` is now `shift-times.until-close.test.ts` and `shift-form.until-close.test.ts`.

## Considered Options

- **Group by kind (all schemas together, all rules together):** one place for each kind of file. But a change to one subject then touches several folders. Rejected.
- **A `__test__/` folder per subject:** the same as the API. But this package has only unit tests, so each folder would only hold tests of one file each. Rejected.
- **Leave the files flat and rely on names:** no move. Rejected for the 45 files in one folder.
