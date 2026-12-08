# Dance Privates

A booking website for dance teachers who teach private lessons. This is a clickable prototype to show teachers. It has a sample teacher, a sample schedule across two studio rooms, and a fake booking flow.

## What's in the prototype

- **Splash page**: the teacher's name and intro, the next open lesson, an about section, styles taught, lessons and prices, policies, the studio location with a floor plan, and contact details.
- **Schedule**: a week at a time, a day at a time, with a column for each room (Studio A and Studio B). Each time shows as open, booked, a group class, or your own lesson. The teacher can only be in one room at a time, so booking 6 pm in Studio A takes 6 pm in Studio B off the board too.
- **Booking flow**: pick an open time, make an account (or sign in), choose a lesson type and how to be reminded (text, email or both), and confirm. The confirmation shows a preview of the reminder text and email sent the day before.
- **Your upcoming lessons**: shows a signed-in student's lessons. They can cancel online up to 24 hours before a lesson.

Everything is fake for now. The schedule is generated, and accounts and bookings are saved only in the visitor's browser (localStorage). No texts or emails are sent. **Reset demo bookings** in the footer clears it.

## Run it

Open `index.html` in a browser. Or serve the folder and visit http://localhost:8000:

```sh
python3 -m http.server 8000
```

There's no build step and no dependencies, apart from two Google Fonts.

## Set it up for a new teacher

Everything specific to a teacher lives in **`js/config.js`**:

| Key | What it controls |
| --- | --- |
| `site` | Browser tab title and the prototype notice bar (set `sampleNotice: ""` to hide it) |
| `teacher` | Name, intro, bio paragraphs, quick facts, styles taught, photo |
| `studio` | Studio name, address, phone, email, parking notes |
| `rooms` | One schedule column per room; `sqft` sizes the floor plan |
| `lessons` | Lesson types, lengths and prices |
| `booking` | Slot length, how many weeks ahead people can book, minimum notice, cancellation window, one-teacher-at-a-time rule |
| `hours` | Weekly open hours for each room |
| `blocks` | Weekly group classes or rehearsals that take the teacher's time |
| `reminders` | When reminders go out, plus the text and email wording |
| `policies` | "Before your lesson" and "Cancelling" lists |

To add a photo, put it in an `img/` folder and set `teacher.photo: "img/name.jpg"`.

## Files

```
index.html       page structure
css/styles.css   all styling (light and dark)
js/config.js     the teacher's details: edit this per teacher
js/app.js        rendering, sample schedule and booking flow
docs/ROADMAP.md  what's missing, open questions and the plan to make it real
```

## Next

See [docs/ROADMAP.md](docs/ROADMAP.md).
