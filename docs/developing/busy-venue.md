# What the busy Venue holds

This page is for developers trying out Rota Ready with made-up data. Look up here who you can sign in as and what you'll find in The Red Lion, the made-up pub.

A Venue is one pub or restaurant. To build this one, [run the app](run-it-yourself.md). That seeds the database, which means filling it with made-up data. To put it back as it was, [reseed it](reseed-the-venue.md).

## Who you can sign in as

The password for both is `seeded`.

| Email | Who they are |
| --- | --- |
| `dev@seeded.com` | The Owner, who can change everything |
| `manager@seeded.com` | A Manager with **Can view** on the Kitchen, who can read its Published Rotas and change nothing |

A Manager is somebody the Owner lets into some of the rotas. One with **Can edit** can change a Rota.

## The Venue

- It is on the Preview Plan, which has everything Pro has, including emails and Managers, plus Draft with AI and Shift Needs, the Shifts a Department wants filled each week.
- It has two Departments, a Kitchen and a Bar, each with its own Opening Hours, Close-down Time, Roles and Shift Needs. The Kitchen is closed on Mondays.
- It has 13 Staff Members: 11 working, one Archived, and one whose only Role has moved from the Bar to the Kitchen.
- Some are Unavailable on certain dates, or at the same times every week.

## The Weeks

The dates follow the day you seed.

| Week | What's in it |
| --- | --- |
| Last Week | Published, with every Shift marked Seen |
| This Week | Published, with Shifts marked Seen, Needs cover and Not seen, one changed, one removed and one new |
| Next Week | Published, with no answers yet |
| The Week after | A Draft, with a Special Day for a quiz night |
| Before last Week | Eight more Published Weeks, with quiet Mondays and Tuesdays, busy Fridays and Saturdays, days off and swaps |
| Last Christmas | Published, closed on Christmas Day, with extra cover on Christmas Eve and Boxing Day |

A Special Day closes the pub for the Christmas Day Bank Holiday every year. That holiday isn't always on 25 December. One Staff Member is on holiday for the first Christmas Week after the Draft.

The Venue also has made-up usage and error records, for the Operator page, where whoever runs Rota Ready sees how it is used and what goes wrong.

[red-lion.ts](../../apps/api/src/ready-made-venue/red-lion.ts) builds the Venue. The [dev seed](../../apps/api/src/dev-seed) adds the Manager's sign-in and the usage and error records.
