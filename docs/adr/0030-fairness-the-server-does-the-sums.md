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

So the draft is told never to leave a Shift Need unfilled to give time back, and a note such as "wants every hour going" beats a day off. This keeps the decision of 2026-12-13 that Shift Needs win over instructions (#532). The sixth-day rule in the first line arrives with #1261.

Only the hard rules are enforced when a drafted Shift is saved (ADR-0015); the Owner's own Shifts are refused for an overlap and only warned about for the other rules. The rest is in the prompt. Fairness is never enforced, because a person may want the extra hours.

## The server does the sums

The model is told results, such as "owed a full day off" or "about 8 h short, room for one more Shift", with the hours to aim for. It is never asked to work out a balance. Adding up months of Shifts is something a model can get wrong without anyone noticing, and the screens that list who is owed what (#1264) need the same numbers.

The sums are a pure function in `packages/shared` (`timeBalanceOf`), loaded for a whole team by the draft endpoint. #1264 moves that loading to a module when it needs it too. The prompt gets them in a `<fairness>` block, one line for each Staff Member and thing to say, so a new fairness rule adds lines there.

## The balance

- A Week counts when the drafted Department has a Shift in it, from the first Week the Staff Member was on a Rota. Their Shifts in every Department count, Drafts included, except one they've asked for cover on.
- A Week is part-built for somebody when any Department they work in has a Draft Rota that Week, or another Department they have had Shifts in during the last eight Weeks has no Rota for it. Such a Week can make them over, never short. A Staff Member with no Shifts in it is left out. One with fewer hours than their target pays off time owed with the difference, and no more.
- A past Week with any Unavailable date, or no free day, can make them over, never short, in the same way.
- Somebody's usual days are the middle number of days they worked a Week, over the Weeks they worked in the last eight. Part-built Weeks and Weeks with Unavailable dates are left out, unless there is nothing else.
- A day away counts as worked, a share of their target, when the weekdays they've worked lately, less those away, can't hold their usual days. It never counts past their usual days or the dates they are away. The same share comes off the drafted Week's target. With no free day in that Week, nothing is said about them.
- A changed target is measured against past Weeks too, because the app doesn't keep old targets.
- A later Week pays off an earlier one at face value: 8 hours over, then 8 under, leaves nothing. What is left counts in full for four Weeks, then a fifth less each Week until it is gone after eight. A plain total of recent Weeks would count one half of such a pair again once the other dropped out.
- A day is the middle length of the days they worked in the last eight Weeks, to a quarter hour, as is half of it. With fewer than three, it's the middle day of the others in their usual Role, or 8 hours.
- Less than half a day is left alone. Between half a day and a day owed is a half day. A day or more owed is a full day off, and no more than one is given in a Week. It aims for one day fewer than their usual days, times their day, unless they're away that Week. So somebody who works more days than their target holds can stay over: later drafts ask again, and once one day fewer is their usual, the next day off pays it back.
- Half a day or more short is one more Shift, up to one day's worth. It is later finishes instead for somebody with no free day left for one, who works five days already, or who is less than half a day under their Maximum Hours. Either way, more hours come only where a Shift Need is there to fill; otherwise they stay short that Week. Nothing goes above their Maximum Hours.
- Being short never moves a start: the draft keeps usual start times unless a Shift Need or the Owner's instructions ask otherwise (the Owner, 2026-12-31).
