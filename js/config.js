/*
  Teacher configuration
  ---------------------
  Everything specific to one teacher lives in this file. To set the site up for a
  new teacher, copy the project and edit the values below; no other file needs to change.

  Text values can use these placeholders, which are filled in automatically:
  {teacher} {phone} {studio} {street} {email} {cancelHours}
  Reminder templates can also use: {first} {lesson} {day} {time} {room}
*/
window.STUDIO_CONFIG = {
  site: {
    title: "Marisol Vega · Private Dance Lessons",
    // Shown in a slim bar at the top. Set to "" on a real site.
    sampleNotice: "Prototype with a sample teacher, prices and schedule. Bookings are saved only in this browser and no messages are sent.",
  },

  teacher: {
    name: "Marisol Vega",
    firstName: "Marisol",
    initials: "MV",
    photo: "", // e.g. "img/marisol.jpg". Leave empty to show the monogram.
    lede: "Private salsa, bachata and ballroom lessons for first-timers, couples and competitors.",
    bio: [
      "Marisol grew up dancing salsa at family parties and has taught for twelve years, from couples who have never danced to students getting ready for their first competition.",
      "Lessons are built around you: what you want to dance, where you'll dance it, and how much time you have to practise. Bring a song you love and we'll start there.",
    ],
    facts: [
      ["Teaching since", "2014"],
      ["Levels", "First-timer to competition"],
      ["Lessons in", "English and Spanish"],
    ],
    styles: ["Salsa On1", "Salsa On2", "Bachata", "Cha-cha", "Rumba", "Waltz", "Foxtrot", "Wedding first dance"],
  },

  studio: {
    name: "Maple Hall Dance Studios",
    street: "214 Mill Street, Suite 2",
    city: "Springfield",
    phone: "(555) 014-2290",
    email: "hello@marisolvega.example",
    parking: "Free parking behind the building. Use the side door; the lobby has shoe benches and cubbies.",
  },

  // Rooms shown as columns in the schedule. sqft sizes the rooms on the floor plan.
  rooms: [
    { id: "A", name: "Studio A", detail: "Ballroom floor", sqft: 1200 },
    { id: "B", name: "Studio B", detail: "Mirrored salsa room", sqft: 600 },
  ],

  lessons: [
    { id: "intro", name: "First lesson", minutes: 60, price: 65, desc: "For new students. We find your level, set goals and learn your first pattern." },
    { id: "private", name: "Private lesson", minutes: 60, price: 95, desc: "One-on-one coaching in any style, at your pace." },
    { id: "couple", name: "Couples lesson", minutes: 60, price: 125, desc: "You and a partner, leading and following together." },
    { id: "wedding", name: "Wedding first dance", minutes: 60, price: 125, desc: "Simple choreography to your song, built over a few lessons." },
  ],

  payment: "Pay at the studio by card, cash or Venmo.",

  booking: {
    slotMinutes: 60,
    weeksAhead: 3, // how far ahead students can book
    minNoticeHours: 12, // a lesson can't be booked closer than this to its start
    cancelHours: 24, // students can cancel online up to this many hours before
    oneTeacherAtATime: true, // booking one room blocks the same time in the other rooms
  },

  // Weekly open hours per room. Day numbers: 0 Sunday, 1 Monday ... 6 Saturday.
  // [start hour, end hour] on a 24-hour clock. A missing day means closed.
  hours: {
    A: { 1: [16, 21], 2: [16, 21], 3: [17, 21], 4: [16, 21], 5: [15, 19], 6: [10, 14] },
    B: { 1: [17, 21], 2: [12, 15], 3: [16, 21], 4: [12, 16], 5: [16, 19], 6: [11, 15] },
  },

  // Weekly commitments that take the teacher's time (group classes, rehearsals).
  blocks: [
    { room: "A", day: 2, start: 19, label: "Group class: Salsa 1" },
    { room: "A", day: 4, start: 19, label: "Group class: Bachata" },
    { room: "B", day: 3, start: 20, label: "Team rehearsal" },
  ],

  reminders: {
    hoursBefore: 24,
    sms: "Hi {first}! Reminder: your {lesson} with {teacher} is {day} at {time} in {room}. Reply C to confirm, or call {phone} to reschedule.",
    emailSubject: "Your lesson with {teacher}, {day} at {time}",
    email: "Hi {first}, see you {day} at {time} in {room} at {studio}, {street}. Wear shoes that can turn on a wood floor. Need to reschedule? Reply to this email or call {phone}.",
  },

  policies: {
    before: [
      "Wear shoes with a smooth sole that can turn. Dance shoes are great but not required.",
      "Arrive five minutes early to change shoes; lessons start and end on time.",
      "Bring water. Couples, bring your partner; wedding couples, bring your song.",
      "Booking for someone under 18? A parent or guardian makes the account and stays in the building.",
    ],
    cancel: [
      "Cancel or reschedule for free up to {cancelHours} hours before your lesson, online under Your upcoming lessons.",
      "Inside {cancelHours} hours, call or text {phone}. Late cancellations are charged half the lesson price.",
      "A missed lesson without notice is charged in full.",
      "If {teacher} has to cancel, you'll get a text and an email, and first pick of new times.",
    ],
  },

  // Prototype only: share of open times shown as already booked by other students.
  demo: { bookedShare: 0.45 },
};
