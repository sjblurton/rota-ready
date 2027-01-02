# Rota Ready

Weekly staff scheduling for UK pubs and restaurants: an owner builds a week of shifts, publishes it, and each staff member sees their shifts, and can ask for cover on one, from a private link.

## People and places

**Venue**:
A single pub or restaurant, with its own timezone, staff and rotas. The boundary nothing crosses: every other thing belongs to exactly one Venue.
_Avoid_: Business, site, location, tenant (in UI copy)

**App name** and **App letters**:
What a Venue's staff app is called on a phone (up to 12 characters) and the one or two characters on its icon. Both come from the Venue's name unless the Owner sets their own.
_Avoid_: Initials, short name, app title

**Department**:
An area of a Venue that has its own Rota each Week, such as Kitchen, Bar or Floor. Each Role belongs to exactly one Department, and each Department has its own Opening Hours and Close-down Time. Every Venue has at least one Department, "Main" until the Owner renames it; while a Venue has only one, nobody sees Departments at all. Staff Members belong to the Venue, not a Department, and work in any Department whose Roles they work.
_Avoid_: Section (a kitchen section is closer to a Role), team, area, Rota (when you mean the Department)

**User**:
A person with a login, keyed by their Supabase user ID. A User becomes a Venue Member when linked to a Venue; until then they can't see any Venue's data.
_Avoid_: Account, login (as a noun)

**Venue Member**:
A person who logs in and manages a Venue. Each has a Member Role: `owner` or `manager`.
_Avoid_: User (when you mean someone linked to a Venue), admin, account

**Owner**:
A Venue Member whose Member Role is `owner`.
_Avoid_: Manager (a different Member Role), boss

**Manager**:
A Venue Member whose Member Role is `manager`, on Pro or Preview. What they can see and change in each Department is their Department Access. Being a Manager doesn't make someone a Staff Member: a Manager who also works Shifts is added as a Staff Member like anyone else, and the two aren't linked. Only the Owner adds and removes Managers. The Plan, billing, text costs, Departments, Opening Hours, Close-down Times, Special Days and Venue Members stay with the Owner.
_Avoid_: Admin, supervisor

**Department Access**:
What the Owner lets one Manager do in one Department: No access, Can view or Can edit. Can view shows the Department's Published Rotas, never its Drafts. Can edit includes everything Can view allows, and Drafts, the Department's Roles and Shift Needs, and changing the details of any Staff Member who works one of the Department's Roles. A Manager with Can edit can also bring in any other Staff Member at the Venue, seeing only their name and usual Role until they give them one of the Department's Roles. A new Manager has No access to every Department until the Owner changes it. Several Managers can have Can edit on the same Department.
_Avoid_: Permission, rights, read/write

**Manager Invite**:
What the Owner sends to make someone a Manager: a link for one email address, with the Department Access they'll have. It works once and expires after 7 days, and the Owner can cancel it or send a new one.
_Avoid_: Staff Link (that shows a Staff Member their Shifts, with no login)

**Operator**:
A User who runs Rota Ready itself, not a Venue. The Operator can see how every Venue uses the app and the errors people hit, but no Venue's Rotas or Staff Members through that view. Being the Operator doesn't make someone a Venue Member.
_Avoid_: Admin, superuser, staff

**Staff Member**:
A person who works shifts at a Venue. Staff Members never log in; they reach their shifts through their Staff Link. The same human working at two Venues is two Staff Members. On Pro, a Staff Member can turn texts off from their Staff Link, but not emails.
_Avoid_: Employee, worker, user, team member

**Archive**:
What the Owner or a Manager does when a Staff Member stops working at the Venue. A Manager can archive someone only with Can edit on every Department whose Roles they work; otherwise the Owner does it. Someone can be archived only once none of their Shifts is still to come, so no Shift is left with a person who has gone. An archived Staff Member drops off the staff list and future Rotas, and their email address is removed, so the same person can be added again later.
The Owner also archives a Role the Venue no longer uses. It can be archived only once it's nobody's usual Role. An archived Role can't be picked for new Shifts or cover needs, comes off the Roles Staff Members can work, and stays on the Shifts that already have it.
The Owner archives a Department once none of its Shifts is still to come and none of its Roles is still in use. A Venue's last Department can't be archived.
_Avoid_: Delete, remove, deactivate

**Role**:
A job at a Venue, from the Venue's own list, e.g. Bar, Floor, Pastry, Sous Chef. Each Role belongs to one Department. A Shift is for one Role. A Staff Member can work one or more Roles, one of which is their usual Role. Not to be confused with Member Role.
_Avoid_: Position, job title, Member Role

**Member Role**:
What a Venue Member is allowed to do at a Venue. Not to be confused with Role.
_Avoid_: Role (on its own), permission, access level

**Unavailable**:
When a Staff Member can't work. Either every week (a weekday, all day or between times, e.g. every Tuesday, or weekdays before 17:00) or on dates (whole days, e.g. 4–10 August). Everyone is available unless the Owner says otherwise, and the AI never places a Shift when someone is Unavailable.
_Avoid_: Time off, holiday, leave, absence, availability

**Maximum Hours**:
The most a Staff Member should work in a Week, set by the Owner beside their Target Hours. Their Shifts in every Department count, Drafts included, each in the Week it starts. Going over shows a warning on each of their Shifts that Week, not a refusal.
_Avoid_: Hours cap, limit, contracted hours

**Balance**:
How far a Staff Member is over or short of their Target Hours across recent Weeks, which Draft with AI evens out. A Staff Member with no Target Hours has no balance. Only whoever makes the Rota hears about it, never other staff. [ADR-0030](docs/adr/0030-fairness-the-server-does-the-sums.md) says what counts.
_Avoid_: Time in lieu, TOIL, flexitime, overtime

**Anti-burnout**:
Draft with AI's rule against two heavy Weeks in a row: when a Staff Member has six or more working days in the Week before or the Week after, a draft gives them at most five, even if a Shift stays unfilled. For counting days in a Week, a working day is a day with a Shift starting on it, in any Department, leaving out Shifts asked for cover on ([ADR-0030](docs/adr/0030-fairness-the-server-does-the-sums.md)). It doesn't limit what the Owner or a Manager adds by hand.
_Avoid_: Working time rule, burnout limit

## Scheduling

**Week**:
Monday 00:00 to Sunday 23:59 in the Venue's timezone.
_Avoid_: Period, cycle

**Rota**:
All of one Department's Shifts for one Week, and the Staff Members listed on it. It is either Draft or Published, on its own: one Department can Publish while another is still a Draft.
_Avoid_: Schedule, roster, timetable

**Rota Row**:
A Staff Member listed on a Rota, with or without Shifts on it yet. Giving someone a Shift lists them; removing them from a Rota removes their Shifts on it. A Week's Rota starts with the previous Week's Rota Rows; a new Department's first Rota starts with none.
_Avoid_: Line, entry, team

**Shift**:
One Staff Member working one continuous stretch of time at a Venue, in one Department. A Shift belongs to the day and Week in which it starts, in the Venue's timezone, and stays in the Department it was made in even if its Role moves to another. A Staff Member's Shifts never overlap, whichever Departments they're in.
_Avoid_: Slot, booking, session

**Overnight Shift**:
A Shift that ends on a later calendar day than it starts, e.g. 20:00–02:00 (+1).
_Avoid_: split shift

**Late Shift**:
A Shift that finishes at or after its Department's closing time that day, or is Until Close. The closing time is the end of the last opening period, before Close-down Time, on the day the Shift starts. Compare counts each Staff Member's Late Shifts.
_Avoid_: Closing shift

**Until Close**:
A Shift that ends when its Department closes instead of at a set time, shown as "18:00–close". Close is the end of the Department's opening period the Shift runs into, plus the Department's Close-down Time. When those hours change, an Until Close Shift that hasn't started moves with them, unless its new end would overlap another of the Staff Member's Shifts: then its end stays where it was and the Rota marks it "Not following close" until the Owner edits it or the hours change again.
_Avoid_: Open-ended shift, finish

**Close-down Time**:
How long after closing the staff on an Until Close Shift are counted as working, set for each Department (60 minutes unless changed). It's a planning estimate that keeps hours and rest between Shifts from being undercounted, not a record of when anyone finished.
_Avoid_: Clean-down, overrun

**Opening Hours**:
When a Department serves customers, set for each weekday as one or more opening periods, such as lunch and dinner; the kitchen can close at 22:00 while the bar runs to 01:00. A period that runs past midnight belongs to the day it starts. A weekday with no periods is closed. Staff often work outside Opening Hours, for prep and close-down.
_Avoid_: Trading hours, staffed hours

**Special Day**:
One date whose hours differ from the usual Opening Hours: either closed, like Christmas Day, or open with its own periods, like a late private party. It belongs to the Venue, and its hours apply to every Department unless a Department differs: it can keep its usual Opening Hours, be closed, or have its own periods, like a Kitchen closing at 20:00 on Boxing Day while the Bar stays open late. For each Department it wins over that Department's Opening Hours for that date. A Special Day can repeat every year: on the same Bank Holiday if it was made from one (so Easter Monday follows Easter), otherwise on the same date. One year of a repeating Special Day can be changed alone, which adds a one-off Special Day for that date that wins over the repeating one.
_Avoid_: Exception, closure, holiday

**Bank Holiday**:
A UK public holiday in the Venue's part of the UK: England and Wales, Scotland, or Northern Ireland. It's shown on the Rota to help plan a busier day, and changes the Venue's hours only if the Owner adds a Special Day.
_Avoid_: Public holiday

**Big Day**:
Christmas Eve, Christmas Day, Boxing Day, New Year's Eve, New Year's Day or another Bank Holiday: a day people take turns on. Last time is the same date a year before for the first five, and the Bank Holiday of the same name a year before for the others. A Bank Holiday moved off a weekend is a day of its own, and looks back only at a moved one. A day with no such date has no last time. Draft with AI is asked to give the day to others first, and to whoever worked it last time only if it has to. It drafts the day like any other when nobody is on record. A note or an instruction asking for the day wins, and so does a Shift Need. A Manager's draft is sent no notes, and takes turns only when the Manager has access to every Department.
_Avoid_: Special date, premium day. A Special Day is a different thing: a date with its own hours.

**Shift Need**:
One Shift a Department wants filled each week: a weekday, a Role, its times (a start or From opening, an end or Until Close) and how many people, e.g. "Friday, Bar, 18:00–close, 2". From opening starts when the Department opens that day, at its first opening on a split day, following a Special Day's hours. A Shift on the Rota counts towards a Shift Need when it's the same Role on the same day at about the same times. Any Staff Member who can work that Role counts, including one who covers it, such as a Sous Chef who can work Head Chef. Without Shift Needs, the pattern of recent Weeks says what's wanted. Only on Preview for now.
_Avoid_: Cover requirement, slot, template

**Rest warning**:
A warning on the Rota that a Staff Member gets too little rest: under 11 hours between working days (daily rest), where a working day is Shifts with short breaks between them, such as lunch and dinner, that fit within 13 hours, or no 24-hour break inside a Week (weekly rest). Shifts in every Department count, Drafts included. It's a warning, not a refusal, because the law allows exceptions Rota Ready can't see.
_Avoid_: Rest violation, breach (in UI copy)

**Draft**:
A Rota that staff cannot see yet.
_Avoid_: Unpublished, pending (Not seen is a Shift Response)

**Published**:
A Rota whose Shifts staff can see and respond to. A Published Rota can still be edited.
_Avoid_: Live, sent, final

**Publish**:
Making a Department's Draft Rota Published, so each Staff Member with Shifts on it can see them on their Staff Link. On Pro, Rota Ready emails the link to those with an email address and the Owner sends it to the others. On Free, Rota Ready sends nothing and the Owner sends the links.
_Avoid_: Send, release

**Suggested Shift**:
A Shift the AI added to a Draft that the Owner hasn't yet edited or Published. It shows a "Drafted by AI" badge while the Rota is a Draft. Editing it clears the badge, and Publishing the Rota hides it, so Staff never see it. Copy Last Week never makes one. The Owner can remove all those of a Department's Week at once.
_Avoid_: AI Shift, draft Shift, proposed Shift

**Rota History**:
The saved record of who changed a Rota, when, and what it said before and after. It covers Shifts (including each one Draft with AI saves), Rota Rows, Copy Last Week, Publish, Send Updates, Discard Changes and removing a Week's Suggested Shifts, and is kept for 12 months. It points at Staff Members, Roles and Shifts by ID (ADR-0023). Nobody sees it in the app yet.
_Avoid_: Audit log, activity, usage (what Rota Ready records about how the app is used)

**Copy Last Week**:
Filling an empty Draft Rota with the same Department's previous Week's Rota Rows and Shifts, moved forward by seven days. Every other Staff Member who works one of the Department's Roles and isn't archived is listed too, with no Shifts. A Shift that would overlap one the Staff Member already has, in any Department, is left out.

## Staff responses

**Staff Link**:
A Staff Member's private, stable URL showing their own upcoming Shifts in Published Rotas, from every Department, in one list. From it they can also see the whole Rota of each Department they work in, for this Week and later ones, once it's Published: names, Roles and times, with closed days and Bank Holidays. One live Staff Link per Staff Member; regenerating it revokes the old one. It shows each Shift as the Staff Member was last notified of it, so a change the Owner makes to a Published Rota reaches it only at Send Updates, and a Shift added since doesn't show yet. Notes and Role aren't part of what staff are notified of, so they show as they are now.
_Avoid_: Magic link, invite, login link

**Shift Response**:
A Staff Member's answer to a Shift: Not seen or Seen. Seen only says they have looked at it, so asking for cover later breaks no promise. Asking for cover on a Shift marks it Seen too. A Staff Member marks Shifts Seen with one **Seen all** button on their Staff Link, which marks only the Shifts the page shows, as it shows them. Opening the page never counts. Shifts answered Confirmed before Seen existed show as Seen.
_Avoid_: Status (too broad), RSVP, acceptance

**Cover Request**:
A Staff Member saying they need someone else to work one of their Shifts, from their Staff Link, with a reason if they want to give one. The Shift stays theirs until someone else is approved to work it, and asking marks it Seen. Their Staff Link shows it as "Asked for cover" and the Rota as "Needs cover". They can take it back ("I can work it"), and the Shift then shows as Seen. It closes when the Shift starts, and the Shift then shows as Seen. Shifts Declined before Cover Requests existed count as Cover Requests. A Shift they asked for cover on does not count as a day they worked, even once the request has closed.
_Avoid_: Decline, Decline Reason (what this replaced), swap (a swap is two covers agreed between the people)

**No Reply**:
How a Shift shows once it has started while its Shift Response is still Not seen. It is not a fourth Shift Response: the stored answer stays Not seen, but the Staff Member can no longer answer.
_Avoid_: Missed, expired, no-show (it says nothing about whether they turned up)

**Changed Shift**:
A Shift in a Published Rota whose date, time or Staff Member has been changed since the affected staff were last Notified. Switching a Shift to or from Until Close counts as a change of time; an Until Close Shift's end moving with its Department's close does not, because staff still see "until close". Staff keep seeing the Shift as it was until Send Updates. The Shift Response resets to Not seen when the update is sent, not when the Owner edits: until then a Staff Member can still answer the version they see, and the Owner's Rota shows the Changed Shift as Not seen straight away. Changing notes or Role is not a change of this kind and resets nothing.
_Avoid_: Edited shift, dirty shift

**Removed Shift**:
What a Staff Member sees, once Send Updates has run, when a Shift they were notified about is deleted or reassigned to someone else. Until then the Shift still shows as it was.
_Avoid_: Cancelled shift

**Send Updates**:
Putting the changes since the last Publish or Send Updates, Shifts added since included, on the affected Staff Members' Staff Links. On Pro, Rota Ready emails those with an email address. On Free, Rota Ready sends nothing and the Owner tells them.
_Avoid_: Republish, notify all

**Notified**:
A Staff Member is Notified of a Shift once Publish or Send Updates has put it on their Staff Link, on every Plan. It doesn't mean a message reached them, so what people read says someone was told or emailed only when an email was sent.

**Discard Changes**:
Putting one Department's Published Rota for a Week back to what staff were last notified of: Changed Shifts go back, deleted Shifts and removed Staff Members return, and Shifts added since are deleted. Nobody is notified, and Shift Responses, Cover Requests and notes stay as they are. A change that can't go back, such as to a Shift that has started, stays. Not the **Discard changes** button on "Leave without saving?", which drops only what was typed into an open form.
_Avoid_: Undo, revert, roll back

## Plans

**Plan**:
What a Venue can use in Rota Ready: one of a fixed set, Free, Pro and Preview today. More Plans may join the set later.
_Avoid_: Tier, package, Subscription (that's how a Plan is paid for)

**Free**:
The Plan that costs nothing: one Venue, any number of Departments, and up to 15 Staff Members who aren't archived, each counted once whatever Departments they work in. A Venue with more keeps them all but can't add another. Rota Ready sends Staff Members nothing; the Owner shares each Staff Link.
_Avoid_: Basic, trial

**Pro**:
The paid Plan: Rota Ready emails Staff Members their Staff Link and changes, sends Reminders, and allows unlimited Staff Members. Texts are optional, billed per part up to the Text Cap.
_Avoid_: Premium, paid tier

**Preview**:
Everything Pro includes, plus features that aren't released yet, for trying them out: Draft with AI and Shift Needs. Nobody can choose or buy it in the app; a Venue is put on it by editing the database.
_Avoid_: Beta, trial (Free is the trial), AI plan

**Subscription**:
The paid arrangement through which an Owner keeps one Venue on Pro. An Owner of several Pro Venues has one Subscription for each.
_Avoid_: Plan (that's what the Venue can use), membership, licence

**Reminder**:
An email, and a text if texts are on, sent to a Staff Member the day before one of their Shifts in a Published Rota.
_Avoid_: Alert, nudge

**Text Cap**:
The most an Owner lets a Venue spend on texts in a month. Texts are billed per part (a long text uses more than one) and pause when the cap is reached; emails carry on.
_Avoid_: Allowance, credits, quota, Extra Texts
