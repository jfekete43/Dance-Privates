# Dance Privates

A booking website template for dance teachers who sell private lessons. This is a clickable prototype for showing teachers. The sample teacher teaches competition styles (contemporary, lyrical, jazz and more). She runs two studio rooms and sometimes brings in guest teachers, but every lesson is booked through her.

## The three pages

| Page | Who uses it | What it does |
| --- | --- | --- |
| `index.html` | Families and adult dancers | Splash page and lesson requests (details below) |
| `owner.html` | The owner only | Approves requests and runs the schedule (details below) |
| `legal.html` | Everyone | Template policies and waiver (details below) |

**`index.html`, the public site:**
- The teacher's intro, guest teachers with a short background on each, lessons and prices, and policies.
- A weekly schedule with a column for each room. Every time shows who teaches it, and families can filter by teacher.
- To request a time, a family makes a parent or guardian account and adds their dancer.
- On their first booking they agree to the terms and sign the waiver.
- They can choose text updates, with opt-in wording that meets carrier rules.
- The time is held until the owner approves or declines it. Families see the time by which they'll get an answer. If there's no answer by then, the request expires and they're told.
- When the owner is away, a notice says so and when to expect answers.
- A family with a discount sees their price, with the list price crossed out.

**`owner.html`, the owner dashboard:**
- **Today:** key figures, today's lessons, and the requests waiting for approval. For each request the owner can approve, decline with a note, or change the time or teacher, and sees when it expires.
- **Expiry and time away:**
  - How long requests wait (24, 48 or 72 hours, or until shortly before the lesson).
  - Away dates. Requests wait until the owner is back, and times with guest teachers can be confirmed straight away.
- **Schedule:** add times of any length, one-off or weekly; edit, move, reassign or cancel lessons; time off; book a student who phoned or texted.
- **Students:** waiver status, private notes on each dancer, and a family discount with its reason.
- **Teachers:**
  - Add and edit guest teachers: background (shown on the site), contact details, and how they're paid.
  - What they're sent automatically: tomorrow's lessons the evening before, and a message when a lesson is booked, moved or cancelled.
- **Rates and pay:**
  - Guest teacher pay by week or month, with lesson-by-lesson detail, "Mark paid" and a statement to copy.
  - Lesson rates the owner can change from today or from a future date.
  - Family discounts.
- **Messages:** every text and email the site sends, plus the reminders and teacher schedules coming up.

**`legal.html`:** privacy policy, booking terms, liability waiver and medical release, photo and video rules, and text message terms. These are **templates** for a lawyer to review.

**Try it end to end:**
1. Request a lesson on the site, then open the owner dashboard (linked in the footer) and approve it. Back on the site, the lesson shows as confirmed. If both pages are open in tabs, each updates when the other changes.
2. In the dashboard, open **Expiry and time away**, mark yourself away and save. The site shows the away notice, and the requests show they're held.
3. On **Rates and pay**, change a lesson's rate. The site shows the new price, and lessons already booked keep theirs.

Everything is fake for now:
- The schedule and families are sample data, including about five weeks of past lessons and weekly guest teacher payouts.
- Data is saved only in the browser (localStorage).
- No texts or emails are sent; the dashboard's Messages tab shows what would have gone out.
- **Reset demo data** in the site footer starts over.

## Run it

Open `index.html` in a browser. Or serve the folder and visit http://localhost:8000:

```sh
python3 -m http.server 8000
```

There's no build step and no dependencies, apart from two Google Fonts.

## Set it up for a new teacher

Everything specific to a teacher lives in **`js/config.js`**. Teachers, lesson prices and the request settings in it are only the starting point. Once the site runs, the owner changes them in the dashboard.

| Key | What it controls |
| --- | --- |
| `site` | Browser tab title and the prototype notice bar (set `sampleNotice: ""` to hide it) |
| `theme` | One brand colour for the whole site, plus a darker shade for dark mode |
| `teacher` | The owner: name, intro, bio, quick facts, styles, photo |
| `teachers` | The owner plus any guest teachers: name, role, styles, colour; for guests, a short `bio`, phone and email, what they're sent (`notify`), and how they're paid (`pay`: per lesson, per hour, a percentage, or a room fee) |
| `studio` | Studio name, address, phone, email, parking |
| `rooms` | One schedule column per room; `sqft` sizes the floor plan |
| `lessons` | Lesson types and their starting 45-minute price (other lengths are priced to match) |
| `booking` | Default length, the lengths the owner can pick, break between lessons, how far ahead families can book, minimum notice, cancellation window, and how long unanswered requests wait (`requestExpiryHours`, `requestCutoffHours`, `expiryWarningHours`) |
| `schedule` | Weekly pattern: which teacher is in which room, and when |
| `classes` | Weekly classes or rehearsals that block a room and a teacher |
| `messages` | Wording and timing of every email and text, to families, the owner and guest teachers (`teacherScheduleAt` is when guest teachers get the next day's lessons) |
| `policies` | The "Good to know" lists on the site |
| `legal` | Business name and effective date for the legal page |

To add a photo, put it in an `img/` folder and set `teacher.photo: "img/name.jpg"`.

## Files

```
index.html        public site
owner.html        owner dashboard
legal.html        privacy, terms, waiver, text terms
css/styles.css    shared look (light and dark)
css/owner.css     dashboard layout
js/config.js      the teacher's details: edit this per teacher
js/store.js       shared data layer: teachers, rates, accounts, times, bookings, pay, messages (a server later)
js/site.js        public site behaviour
js/owner.js       dashboard behaviour
docs/ROADMAP.md   decisions so far, what's left, and the plan to make it real
```

## Next

See [docs/ROADMAP.md](docs/ROADMAP.md).
