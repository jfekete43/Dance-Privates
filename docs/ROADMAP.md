# Roadmap

## Decisions so far

| Question | Decision | In the prototype |
| --- | --- | --- |
| Why two rooms? | The owner runs both rooms and sometimes brings in one or two guest teachers. Everything is booked through the owner. | Every time has a teacher. Families see who teaches it and can filter by teacher. Guest teachers never sign in. |
| Dance styles | Competition styles: contemporary, lyrical, jazz, ballet technique, hip hop, tap, acro and so on. | New lesson types (technique, solo cleaning, new solo choreography, duo or trio, audition prep). Accounts are parent accounts with dancers, since most students are minors. |
| Instant booking or approval? | Request and approve. | Requests hold the time. The owner approves, declines with a note, or changes the time or teacher first. The family is told either way. |
| Lesson length | 45 minutes by default, set per time when needed. | The weekly pattern makes 45-minute times. The owner can add or edit any time at 30 to 120 minutes, and the price adjusts. |
| Dashboard | Owner only. | `owner.html`: Today, Schedule, Students, Teachers, Messages. |
| Legal | Needed. | `legal.html` templates. Terms and waiver are agreed once per account at first booking, and text consent is separate and optional. |
| Own site or shared? | Each teacher gets their own site. | See the last section. |

## Open questions

1. **Should requests expire?** For example, if the owner doesn't answer within 48 hours, release the time and tell the family.
2. **Should guest teachers get their schedule automatically?** Today the owner copies it from the Teachers tab. The site could text each guest teacher their lessons the night before, with no account needed.
3. **Guest teacher pay.** Does the owner pay guest teachers per lesson? The Teachers tab already counts lessons and hours, so a pay summary is a small step.
4. **Can families pick a teacher, or only a time?** Right now they pick a time, and the teacher comes with it.
5. **Packages.** Solo choreography is often sold as a bundle, for example 5 lessons. That belongs with payments (phase 2).

## Still to build

### Phase 1: make it real

- **A server and database** in place of the browser storage. `js/store.js` already lists the operations it will need: request, approve, decline, cancel, add times, edit times, time off, add family.
- **Real sign-in:**
  - A password or emailed sign-in link for families.
  - A separate, protected sign-in for the owner, with two-step verification.
- **Real messages.**
  - Email and text sending.
  - A scheduled job that sends each reminder the day before.
  - STOP and HELP replies handled automatically.
- **Calendar sync.** "Add to calendar" for families, and a calendar feed for the owner.
- **Legal review.** A lawyer reviews `legal.html` for the studio's state, especially the waiver for minors.

### Phase 2: money and convenience

- **Payments (Stripe):**
  - Pay when the request is approved, or keep a card on file.
  - Lesson packages.
  - Late-cancel and no-show fees, and refunds.
- **Recurring lessons.** A standing weekly time for a dancer.
- **Waitlist.** When a time opens up, the waitlist gets a text.
- **Lesson notes.** After each lesson, the owner sends parents a short practice note, as the bio promises.

### Phase 3: growth

- Group classes and intensives
- Gift cards
- Reviews collected from real students
- Reports: lessons, revenue, guest teacher hours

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
