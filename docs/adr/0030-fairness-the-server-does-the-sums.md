# Draft with AI is fair in a fixed order, and the server does the sums

Draft with AI used to copy recent Weeks and keep people "near" their Target Hours, so whoever had a heavy Week last month often had another. The fairness spec (#1255) changes that. This records the two decisions every part of it rests on: what wins when its wishes conflict, and who works them out.

## What wins, highest first

1. The hard rules, Maximum Hours included, and no second Week in a row with a sixth day.
2. The Shift Needs.
3. The Owner's instructions for the Week.
4. The Staff Member's note.
5. Fairness.
6. The recent pattern of who works when.

Where there are no Shift Needs, the recent pattern is the starting point, and the Owner's instructions can change it.

So the draft is told never to leave a Shift Need unfilled to give time back, and a note such as "wants every hour going" beats a day off. This keeps the decision of 2026-12-13 that Shift Needs win over instructions (#532).

Only the hard rules are enforced when a drafted Shift is saved (ADR-0015), and no second Week in a row with a sixth day is one of them for a draft, though not for a Shift added by hand. The rest is in the prompt. Fairness is never enforced, because a person may want the extra hours.

## The server does the sums

The model is told results, such as "owed a full day off" or "about 8 h short, room for one more Shift", with the hours to aim for. It is never asked to work out a balance. Adding up months of Shifts is something a model can get wrong without anyone noticing, and the screens that list who is owed what (#1264) need the same numbers.

The sums are a function that only does arithmetic on what it is given, in `packages/shared` (`timeBalanceOf`), loaded for a whole team by the draft endpoint. #1264 moves that loading to a module when it needs it too. The prompt gets them in a `<fairness>` block, one line for each Staff Member and thing to say, so a new fairness rule adds lines there.

## The balance

- A Week counts when the drafted Department has a Shift in it, from the first Week the Staff Member has a Shift in. Their Shifts in every Department count, Drafts included, except one they've asked for cover on.
- A Week is part-built for somebody when any Department they work in has a Draft Rota that Week, or another Department they still work in and have had Shifts in during the last eight Weeks has no Rota for it. The other Department counts from the first Week they had a Shift there. Such a Week can make them over, never short. A Staff Member with no Shifts in it is left out. One with fewer hours than their target pays off time owed with the difference, and no more.
- The first Week somebody has a Shift in is part-built too, so joining midweek never makes them short. Weeks before it are left out, even where they were already on the Rota.
- A Week with no row and no Shifts for them anywhere is left out, because they weren't on the Rota.
- A past Week with any Unavailable date, or no free day, can make them over, never short, in the same way.
- Somebody's usual days are the middle number of days they worked a Week, over the Weeks they worked in the last eight. Part-built Weeks, Weeks the drafted Department wasn't built in and Weeks with Unavailable dates are left out, unless there is nothing else.
- Their regular weekdays are those they work in at least half their usual Weeks. Usual days beyond that many move about.
- A day away counts as worked, a share of their target, when they can't fit their usual days into the Week: the regular weekdays they aren't away, plus their moving days on other weekdays they've worked lately. Working Monday to Thursday and a moving fifth day, Friday to Sunday away credits one day, and Friday alone none. Credit never passes the dates they are away, or takes days worked past their usual days. The same share comes off the drafted Week's target. With no free day in that Week, nothing is said about them.
- A changed target is measured against past Weeks too, because the app doesn't keep old targets.
- A later Week pays off an earlier one at face value: 8 hours over, then 8 under, leaves nothing. What is left counts in full for four Weeks, then a fifth less each Week until it is gone after eight. A plain total of recent Weeks would count one half of such a pair again once the other dropped out.
- A day is the middle length of the days they worked in the last eight Weeks. With fewer than three, it's the middle day of the others in this Department with the same usual Role, or 8 hours. A day, and half a day, are each rounded to a quarter hour.
- Less than half a day is left alone. Between half a day and a day owed is a half day. A day or more owed is a full day off, and no more than one is given in a Week. It aims for their target less a day. In a Week with no day away counted as worked, it also names how few days of that length cover those hours, always at least one fewer than usual. Where those days or Maximum Hours hold less, the hours come down to match. It names no days for somebody in more than one Department: the count would cover them all, and a draft is for one.
- Half a day or more short is one more Shift, up to one day's worth. It is later finishes instead for somebody with no free day left for one, who works five days already, or whose target is under their Maximum Hours by less than half a day; with no gap, nothing changes. Either way, more hours come only where a Shift Need is there to fill; otherwise they stay short that Week. Nothing goes above their Maximum Hours, and an aim is never rounded above them.
- Being short is never meant to move a start: the draft is told to keep usual start times unless a Shift Need or the Owner's instructions ask otherwise (the Owner, 2026-12-31).

## Saturdays, Sundays and Late Shifts

- Shares cover the Weeks Compare shows for the drafted Week: the three before it, and the draft fills the fourth.
- They are shared among people who can work the same Role in the drafted Department, and among anyone those Roles link them to. Each past Week's Saturdays, Sundays or Late Shifts are split between those on the Rota that Week who could have worked one, in proportion to Target Hours, or to recent hours where there is none.
- Somebody whose every-week Unavailable times leave them only one or two of the days the Department usually opens, and not all of them, keeps them and is left out of the shares.
- Somebody can work a day when the server's Unavailable rule would accept a Shift that starts on it during Opening Hours. Free time after midnight alone doesn't count.
- Somebody can work a Late Shift on a day when the same rule would accept one from an hour before closing, or from 23:45 when that hour is past midnight. It runs to just after closing, because an Until Close Shift goes on into the Close-down Time, unless closing is at midnight. Somebody with no such day isn't due one.
- A Saturday or Sunday closed for a Special Day, or closed in the current Opening Hours, isn't counted, because past hours aren't stored. Nothing is said about one the Department is closed on in the drafted Week.
- Somebody is over at a whole Saturday or Sunday above their share, or after working every one of two or more while more than a quarter of a day above it. For Late Shifts it takes a Shift and a half: closer than that is what hours alone already settle.
- A share is a swap. Somebody who isn't owed time off keeps as many Shifts as they would have had. Nothing is said unless somebody else is under theirs and free to take one.
- `fairSharesOf` in `packages/shared` does the sums.

## Days worked

- A working day is a day on which a Shift of theirs starts, in any Department, Drafts included, except one they've asked for cover on. Two Shifts on a day are one.
- Five working days a Week is the aim, and a sixth is for a Shift Need that would otherwise go unfilled. Only the model can tell which that is, so this is in the prompt. The reply to adding a sixth day reminds it to name the person and say why.
- With six or more days in the Week before, or already in the Week after, a sixth day is skipped when the model proposes it. The list of unfilled Shift Needs gives the same reason against that person.
- A sixth day is owed back as a day off for eight Weeks. A later Week with fewer days than they usually work, and fewer than five, gives one back, but only a published, built Week after their first, with them on the Rota and no Unavailable date. Any other Week gives nothing back, even where it really was lighter. Usual days come from the Weeks they worked, with or without Target Hours. The prompt asks for it only where the balance changes nothing else that Week, so one Week never gets two days off for one long Week.
- Five days in a row is the aim, counting the Weeks either side. The draft is told when somebody arrives on three or more, or already starts the next Week on three or more. It isn't told when the Department is closed on a day that would break that run in time. It is not enforced.
- `workDaysOf` and `addsBarredDay` in `packages/shared` do the sums.

## Big days

[Big Day](../../GLOSSARY.md) says which days count and what last time is. The reasons:

- Christmas Eve, Christmas Day, Boxing Day, New Year's Eve and New Year's Day count on their own dates, because that is the day people mind working, wherever the Bank Holiday moved.
- Other Bank Holidays are matched by name, because Easter moves. With no day of that name a year before, as for a coronation, the same date would be an ordinary day, so there is no last time.
- The person's panel and the draft share the code (`apps/api/src/modules/big-days/`).
- Only somebody who worked it last time gets a line in `<fairness>`. The draft treats no record and a day off alike.
- A day the drafted Department is closed gets no line.
- A Manager without access to every Department gets no lines, because who worked a big day comes from every Department, and the panel shows them none either.
- It is in the prompt only, like the shares: Rota Ready doesn't skip a Shift for it.
- Shift Needs come before taking turns. A stronger rule got the day off more often, but some drafts left a Shift Need uncovered, so the turn is what gives way.
