# Roadmap

## Decisions so far

| Question | Decision | In the prototype |
| --- | --- | --- |
| Why two rooms? | The owner runs both rooms and sometimes brings in one or two guest teachers. Everything is booked through the owner. | Every time has a teacher. Families see who teaches it and can filter by teacher. Guest teachers never sign in. |
| Dance styles | Competition styles: contemporary, lyrical, jazz, ballet technique, hip hop, tap, acro and so on. | New lesson types (technique, solo cleaning, new solo choreography, duo or trio, audition prep). Accounts are parent accounts with dancers, since most students are minors. |
| Instant booking or approval? | Request and approve. | Requests hold the time. The owner approves, declines with a note, or changes the time or teacher first. The family is told either way. |
| Lesson length | 45 minutes by default, set per time when needed. | The weekly pattern makes 45-minute times. The owner can add or edit any time at 30 to 120 minutes, and the price adjusts. |
| Dashboard | Owner only. | `owner.html`: Today, Schedule, Students, Teachers, Rates and pay, Messages. |
| Legal | Needed. | `legal.html` templates. Terms and waiver are agreed once per account at first booking, and text consent is separate and optional. |
| Own site or shared? | Each teacher gets their own site. | See the last section. |
| Guest teachers on the site | Each gets a short blurb on their dance background. | Shown under their name. The owner adds and edits guest teachers in the dashboard. |
| Should requests expire? | Yes, but not while the owner is away. | Requests expire after 24, 48 or 72 hours (the owner picks), or only shortly before the lesson. The family is told and the time opens up. The owner gets a text 6 hours before a request expires. If a request would expire while the owner is away, it waits until they're back plus the usual time. The site tells families the owner is away. Optionally, times with guest teachers are confirmed straight away while the owner is away. |
| Guest teacher schedules | Sent automatically. | By text, email or both, per teacher: the next day's lessons at 7 pm, and a message whenever a lesson is booked, moved or cancelled. Dancers are named by first name and last initial. |
| Guest teacher pay | Every option, set per teacher, since studios pay differently. | A set amount per lesson, an hourly rate, a share of the lesson price, or the teacher keeps the lesson price and pays a room fee. The pay summary covers a week or month, with "Mark paid" and a statement to send. |
| Changing rates | The owner changes them easily, now or from a future date. | Each booking keeps the price it was booked at, so a rate change never alters booked or past lessons. |
| Discounts | Per family, for example for committing to weekly lessons. | A percentage and a reason on the family. It applies to new bookings, and optionally to their upcoming ones. |

## Open questions

1. **Can families pick a teacher, or only a time?** Right now they pick a time, and the teacher comes with it.
2. **Packages.** Solo choreography is often sold as a bundle, for example 5 lessons. That belongs with billing (phase 2).
3. **Guest teacher pay for late cancellations and no-shows.** When a family pays a late-cancel fee, does the guest teacher get a share? Today pay counts only lessons taught.
4. **Classes and rehearsals taught by guest teachers.** Should those count toward their pay? Today only private lessons do.
5. **Discount rules.** Should a weekly-commitment discount switch on by itself once a family books a standing weekly time (see recurring lessons), or stay a choice the owner makes per family?

## Still to build

### Phase 1: make it real

- **A server and database** in place of the browser storage. `js/store.js` already lists the operations it will need: request, approve, decline, cancel, add times, edit times, time off, add family, teachers, rates, discounts, pay.
- **Real sign-in:**
  - A password or emailed sign-in link for families.
  - A separate, protected sign-in for the owner, with two-step verification.
- **Real messages.**
  - Email and text sending.
  - A scheduled job that sends each reminder the day before, sends guest teachers their next-day lessons, and expires unanswered requests. In the prototype these run only while a page is open.
  - STOP and HELP replies handled automatically.
- **Calendar sync.** "Add to calendar" for families, and a calendar feed for the owner.
- **Legal review.** A lawyer reviews `legal.html` for the studio's state, especially the waiver for minors.

### Phase 2: billing and convenience

**Billing**, as decided: the owner sends charges, and families pay only what's been sent.

1. Each lesson becomes a **pending charge** in the dashboard, at its booked price and discount. Prices are already stored per booking, so this is ready.
2. The owner reviews pending charges: adjusts one, adds a late-cancel or no-show fee, or removes a charge.
3. The owner **sends** them, one at a time or all for a week. The family gets an email or text with a link.
4. The family pays from **their account on the site**, which shows what's due, what's paid and receipts. There's nothing to pay until the owner has sent it.
5. Also needed: card on file (optional), refunds, lesson packages, and payouts to guest teachers (Stripe Connect, or kept as "Mark paid" records).

Building it uses Stripe: Invoices or Payment Links for the charges, Customer Portal or our own page for families.

- **Recurring lessons.** A standing weekly time for a dancer. This is also where a weekly-commitment discount fits naturally.
- **Waitlist.** When a time opens up, the waitlist gets a text.
- **Lesson notes.** After each lesson, the owner sends parents a short practice note, as the bio promises.

### Phase 3: growth

- Group classes and intensives
- Gift cards
- Reviews collected from real students
- Reports: lessons, revenue, guest teacher hours and pay over time
- Rate history: a report of what each lesson type cost over time (each booking already keeps its price)

## Suggested stack for the real version

| Need | Suggestion |
| --- | --- |
| Website and dashboard | Next.js, hosted on Vercel |
| Database and logins | Supabase (Postgres, sign-in, row-level security) |
| Email | Resend or Postmark, sending from the teacher's own domain |
| Text messages | Twilio |
| Reminders | A scheduled job every 15 minutes |
| Payments (later) | Stripe |

Plan for these early:

- **Texting registration.** US business texting needs A2P 10DLC registration through Twilio before messages deliver reliably. It takes days to weeks. Carriers check that the site has a privacy policy saying phone numbers aren't shared for marketing, and that the opt-in wording is clear. `legal.html` and the booking form already include both.
- **Email domain setup (SPF and DKIM),** or confirmations land in spam.

## Own site per teacher: how to do it without a maintenance trap

Both approaches give every teacher their own site:

- their own domain (for example `marisolvega.com`)
- their own colours, photos and wording
- their own data

Visitors never see a shared brand. The difference is behind the scenes.

**The plan that fits what you want:** one template, one copy per teacher.

- Keep this repository as the **template**. All code changes happen here.
- Each teacher gets their own deployment, with their own domain, database, email sender and texting number.
- A teacher's copy changes **only** `js/config.js` (later, a config record) and their images, never the code.
- When you fix a bug or add a feature, you update the template and redeploy every teacher. Their sites get the improvement without anything being re-done by hand.

The one rule that keeps this working: **never customise code inside a teacher's copy.** If a teacher needs something different, make it a setting in the template that every teacher can use. That way the copies never drift apart, and you're not maintaining many slightly different codebases.
