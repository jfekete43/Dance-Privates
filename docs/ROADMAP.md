# Roadmap and open questions

## Questions to settle first

1. **Why two rooms?** One teacher can't be in two rooms at once. The prototype assumes the teacher moves between rooms and only one room is bookable at a given time (`booking.oneTeacherAtATime`). If the second room is really for a second instructor, the model changes: instructors become their own columns or a filter.
2. **Instant booking, or request and approve?** Some teachers want to vet new students before confirming.
3. **Does a student need an account?** Accounts make reminders, history and self-service cancelling possible. A sign-in link sent by email (no password) removes most of the friction.
4. **Lesson lengths.** The prototype uses fixed 60-minute slots. Many teachers also sell 30 and 45 minute lessons, which needs flexible slots.
5. **One copy per teacher, or one shared platform?** See the section at the end.

## Missing from the prototype

### Phase 1: make it real

- **Real accounts and a database.** Students, bookings, rooms and availability are stored on a server, not in the browser.
- **Teacher dashboard.**
  - Set weekly hours per room, and add or remove one-off slots.
  - Block out vacations and days off.
  - Move, edit or cancel any booking, with an automatic notice to the student.
  - Book a lesson for a student who called or texted.
  - Keep a student list with contact details and private lesson notes.
- **Notifications.**
  - Reminder the day before, by text and/or email.
  - Confirmations when a lesson is booked, changed or cancelled.
  - A notice to the teacher whenever a student books or cancels.
- **Booking rules.** Minimum notice, cancellation window, booking horizon, and buffer time between lessons (the prototype has the first three).
- **Calendar sync.** "Add to calendar" for students, and a calendar feed for the teacher so lessons show up in Google or Apple Calendar.
- **Time zone handling.** Store times in the studio's time zone.
- **Legal basics.**
  - Privacy policy and terms.
  - A record of each student's consent to texts.
  - A liability waiver for dance injuries.
  - Parent or guardian accounts for students under 18.

### Phase 2: money and convenience

- **Payments (Stripe).** Pay when booking, or keep a card on file. Lesson packages (for example 5 lessons at a discount), late-cancel and no-show fees, refunds.
- **Recurring lessons.** A standing weekly time, which is common for private students.
- **Waitlist.** When an open time comes up, the waitlist gets a text automatically.
- **Couples.** Record the partner's name on the booking.
- **Announcements.** The teacher can text or email all students, for example "Studio closed Monday for the holiday".

### Phase 3: growth

- More than one instructor per studio
- Group class sign-ups
- Gift cards
- Reviews and testimonials (real ones, collected from students)
- Simple reports: lessons taught, revenue, no-shows

## Suggested stack for the real version

| Need | Suggestion |
| --- | --- |
| Website and app | Next.js, hosted on Vercel |
| Database and logins | Supabase (Postgres, email sign-in links, row-level security) |
| Email | Resend or Postmark, sending from the teacher's own domain |
| Text messages | Twilio |
| Reminders | A scheduled job every 15 minutes that sends reminders now due and records what was sent |
| Payments (later) | Stripe |

Things to plan for early:

- **US business texting needs registration (A2P 10DLC)** through Twilio before texts deliver reliably. It takes days to weeks and has small one-time and monthly fees. Each text costs around a cent.
- **Email needs domain setup (SPF and DKIM)**, or reminders land in spam.

## One copy per teacher, or one platform?

The current plan is to copy the code for each teacher and fill in their details. The config file makes that easy for a handful of teachers. Copying gets expensive as you add more:

- Every bug fix and new feature has to be applied to every copy.
- Each copy needs its own database, hosting, domain, email setup, and texting number and registration.

The alternative is **one platform for many teachers**:

- One codebase and one database.
- Each teacher gets their own page (for example `marisol.yoursite.com` or their own domain).
- Teachers edit their details in the dashboard, not in code.
- It's more work up front, but much easier to maintain, and it suits a monthly subscription.

**Recommendation:** copy the code for the first one to three teachers while you learn what they need. Build the real backend with a teacher ID on every record from day one, so it can become one platform without a rewrite. Everything in `js/config.js` today maps directly to a `teachers` table plus `rooms`, `lesson_types`, `availability` and `blocks` tables.
