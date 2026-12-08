/*
  Teacher configuration
  ---------------------
  Everything specific to one teacher (the owner) lives in this file. To set the site up
  for a new teacher, copy the project and edit the values below. No other file needs to change.

  Text values can use placeholders that are filled in automatically, such as
  {teacher} {brand} {phone} {studio} {street} {email} {cancelHours} {replyWithin}.
  Message templates can also use {first} {dancer} {lesson} {day} {time} {with} {room} {minutes}
  {price} {note} {replyBy} {away}. Messages to guest teachers can use {tfirst} and {list}.

  Teachers, lesson prices and the request settings are only the starting point: once the
  site runs, the owner changes them in the dashboard.
*/
window.STUDIO_CONFIG = {
  site: {
    title: "Marisol Vega · Private Dance Lessons",
    // Shown in a slim bar at the top. Set to "" on a real site.
    sampleNotice: "Prototype with a sample teacher, prices and schedule. Data is saved only in this browser and no messages are sent.",
  },

  // One colour drives the whole look: hero, buttons, links. "night" is the hero in dark mode.
  theme: { brand: "#c4143a", night: "#7d0d28" },

  // The owner: the teacher whose site this is.
  teacher: {
    name: "Marisol Vega",
    firstName: "Marisol",
    initials: "MV",
    photo: "", // e.g. "img/marisol.jpg". Leave empty to show the monogram.
    ages: "7 to adult",
    lede: "Private lessons in contemporary, lyrical and jazz for competition dancers, from first solo to nationals.",
    bio: [
      "Marisol has choreographed and coached competition solos for twelve seasons. Her lessons mix clean technique with the storytelling that lifts a contemporary or lyrical piece.",
      "Every lesson starts with what the dancer needs right now: a new solo, a cleaner turn sequence, or confidence for an audition. Parents get a short note after each lesson on what to practise.",
    ],
    facts: [
      ["Teaching since", "2014"],
      ["Levels", "Recreational to elite"],
      ["Ages", "7 to adult"],
    ],
    styles: ["Contemporary", "Lyrical", "Jazz", "Ballet technique", "Hip hop", "Tap", "Musical theatre", "Acro", "Leaps and turns", "Improv"],
  },

  // Everyone who can be assigned to a time. Only the owner signs in; guest teachers
  // are shown on the site and in the owner's dashboard but never log in.
  //   bio     shown under the guest teacher on the site
  //   notify  what they're sent automatically: nightly (tomorrow's lessons, the evening before),
  //           changes (a lesson booked, moved or cancelled), by "text", "email" or "both"
  //   pay     model: "perLesson" ($ rate per lesson), "perHour" ($ rate per hour taught),
  //           "percent" (rate % of the lesson price), "roomFee" (they keep the lesson price
  //           and pay the studio rate $ per hour), or "none"
  teachers: [
    { id: "marisol", name: "Marisol Vega", short: "Marisol", role: "Owner and choreographer", owner: true, color: "#c4143a", styles: ["Contemporary", "Lyrical", "Jazz"] },
    {
      id: "jordan", name: "Jordan Ellis", short: "Jordan", role: "Guest teacher", color: "#0f7c86", styles: ["Jazz", "Hip hop", "Tap"],
      bio: "Jordan spent six seasons in the ensemble of a national musical theatre tour before coming home to teach. Expect sharp musicality, fast footwork and jazz that hits every accent.",
      phone: "(555) 014-3381", email: "jordan.ellis@example.com",
      notify: { nightly: true, changes: true, by: "text" },
      pay: { model: "percent", rate: 60 },
    },
    {
      id: "tess", name: "Tess Okafor", short: "Tess", role: "Guest teacher", color: "#7a5af0", styles: ["Ballet technique", "Contemporary", "Acro"],
      bio: "Tess trained at a pre-professional ballet school and danced four years with a contemporary company. She builds clean lines and extensions, and teaches acro tricks with safe, step-by-step progressions.",
      phone: "(555) 014-7725", email: "tess.okafor@example.com",
      notify: { nightly: true, changes: true, by: "both" },
      pay: { model: "perHour", rate: 50 },
    },
  ],

  studio: {
    name: "Maple Hall Dance Studios",
    street: "214 Mill Street, Suite 2",
    city: "Springfield",
    phone: "(555) 014-2290",
    email: "hello@marisolvega.example",
    parking: "Free parking behind the building. Use the side door; the lobby has benches and cubbies for bags and shoes.",
  },

  // Rooms shown side by side in the schedule. sqft sizes the rooms on the floor plan.
  rooms: [
    { id: "A", name: "Studio A", detail: "Sprung floor, full mirror wall", sqft: 1200 },
    { id: "B", name: "Studio B", detail: "Marley floor, ballet barres", sqft: 700 },
  ],

  // Starting prices, for 45 minutes. Other lengths are priced to match, rounded to $5.
  // The owner changes prices in the dashboard; each booking keeps the price it was booked at.
  lessons: [
    { id: "technique", name: "Technique", per45: 75, desc: "Turns, leaps, extensions and flexibility, built around the dancer's body." },
    { id: "solo", name: "Solo cleaning", per45: 75, desc: "Polish a competition solo: spacing, timing, facials and stamina." },
    { id: "choreo", name: "New solo choreography", per45: 85, desc: "A new routine to the dancer's music, usually over four to six lessons." },
    { id: "duo", name: "Duo or trio", per45: 110, desc: "Two or three dancers together. The price is for the group." },
    { id: "prep", name: "Audition and convention prep", per45: 75, desc: "Across the floor, improv, and picking up combinations fast." },
  ],

  payment: "Pay at the studio by card, cash or Venmo.",

  booking: {
    defaultMinutes: 45, // length of the times generated from the weekly schedule
    lengths: [30, 45, 60, 75, 90, 120], // lengths the owner can pick when adding or editing a time
    gapMinutes: 0, // break between back-to-back lessons
    weeksAhead: 3, // how far ahead families can request
    minNoticeHours: 12, // a time can't be requested closer than this to its start
    cancelHours: 24, // families can cancel online up to this many hours before
    requestExpiryHours: 48, // unanswered requests expire after this long (0: only as the lesson gets close). The owner can change it.
    requestCutoffHours: 3, // a request still unanswered this close to the lesson expires
    expiryWarningHours: 6, // text the owner this long before a request expires
  },

  // Weekly schedule: who teaches in which room, when. Times are 24-hour "HH:MM".
  // Days: 0 Sunday, 1 Monday ... 6 Saturday.
  schedule: [
    { room: "A", teacher: "marisol", days: [1, 2, 3, 4], from: "15:30", to: "20:00" },
    { room: "B", teacher: "marisol", days: [5], from: "15:30", to: "18:30" },
    { room: "A", teacher: "marisol", days: [6], from: "09:00", to: "13:30" },
    { room: "B", teacher: "jordan", days: [2, 4], from: "16:00", to: "19:45" },
    { room: "B", teacher: "tess", days: [1, 3], from: "16:30", to: "19:30" },
    { room: "B", teacher: "tess", days: [6], from: "10:00", to: "12:15" },
  ],

  // Weekly classes or rehearsals that take a room and a teacher's time.
  classes: [
    { room: "A", teacher: "marisol", day: 2, from: "18:15", to: "19:15", label: "Competition team rehearsal" },
    { room: "A", teacher: "marisol", day: 4, from: "17:45", to: "18:30", label: "Leaps and turns class" },
  ],

  // What the site sends, and when. Texts start with the business name and include opt-out wording.
  messages: {
    reminderHoursBefore: 24,
    requestReceived: {
      subject: "We got your request for {day} at {time}",
      body: "Hi {first}, thanks for requesting a {lesson} lesson for {dancer} on {day} at {time} with {with}. {away} {teacher} will reply {replyBy}, and the time is held for you until then.",
    },
    approved: {
      subject: "Confirmed: {dancer}, {day} at {time}",
      body: "Hi {first}, {dancer}'s {lesson} lesson is confirmed for {day} at {time} with {with} in {room}, {studio}, {street}. Need to change it? Reply to this email or call {phone}.",
      sms: "{brand}: {dancer}'s lesson {day} at {time} with {with} is confirmed. {room}, {street}. Reply STOP to opt out.",
    },
    declined: {
      subject: "About your request for {day} at {time}",
      body: "Hi {first}, {teacher} can't take the {day} {time} lesson for {dancer}. {note} Please pick another time on the website, or call {phone}.",
      sms: "{brand}: sorry, {day} at {time} isn't available for {dancer}. {note} Please pick another time online. Reply STOP to opt out.",
    },
    changed: {
      subject: "Lesson change: {dancer}, now {day} at {time}",
      body: "Hi {first}, {dancer}'s lesson has changed. It's now {day} at {time}, {minutes} minutes with {with} in {room}. Questions? Call {phone}.",
      sms: "{brand}: {dancer}'s lesson is now {day} at {time} with {with} in {room}. Reply STOP to opt out.",
    },
    cancelled: {
      subject: "Cancelled: {dancer}, {day} at {time}",
      body: "Hi {first}, {dancer}'s lesson on {day} at {time} is cancelled. {note} You can request a new time on the website.",
      sms: "{brand}: {dancer}'s lesson {day} at {time} is cancelled. {note} Reply STOP to opt out.",
    },
    reminder: {
      subject: "See you tomorrow at {time}",
      body: "Hi {first}, a reminder that {dancer} has a {lesson} lesson {day} at {time} with {with} in {room}. Bring water and the right shoes. To reschedule, call {phone}.",
      sms: "{brand}: reminder, {dancer} has a lesson {day} at {time} with {with}, {room}. Reply C to confirm or STOP to opt out.",
    },
    expired: {
      subject: "Your request for {day} at {time} expired",
      body: "Hi {first}, we're sorry: {teacher} couldn't confirm {dancer}'s {lesson} lesson on {day} at {time} in time, so the request has expired. Please request another time on the website, or call {phone}.",
      sms: "{brand}: sorry, your request for {dancer} on {day} at {time} expired before it could be confirmed. Please pick another time online. Reply STOP to opt out.",
    },
    // Sent to the owner when a family requests or cancels, or a request is about to expire.
    ownerNewRequest: "New request: {parent} for {dancer}, {lesson}, {day} at {time} with {with}.",
    ownerCancelled: "{parent} cancelled {dancer}'s lesson {day} at {time} with {with}.",
    ownerExpiring: "Reminder: {parent}'s request for {dancer}, {day} at {time} with {with}, expires {expires} unless you answer.",
    ownerAutoApproved: "Booked while you're away: {parent} for {dancer}, {lesson}, {day} at {time} with {with}.",

    // Sent to guest teachers. Dancers are named by first name and last initial.
    teacherScheduleAt: "19:00", // when the nightly schedule goes out, the evening before
    teacherNightly: {
      subject: "Your lessons tomorrow, {day}",
      body: "Hi {tfirst}, here are your lessons for tomorrow, {day}, at {studio}, {street}:\n{list}\nQuestions? Call {teacher} at {phone}.",
      sms: "{brand}: your lessons tomorrow, {day}: {list}. Reply STOP to opt out.",
    },
    teacherBooked: {
      subject: "New lesson: {day} at {time}",
      body: "Hi {tfirst}, you have a new lesson: {dancer}, {lesson}, {minutes} min, {day} at {time} in {room}.",
      sms: "{brand}: new lesson {day} at {time}, {dancer}, {lesson}, {minutes} min, {room}. Reply STOP to opt out.",
    },
    teacherChanged: {
      subject: "Lesson moved: {dancer}, now {day} at {time}",
      body: "Hi {tfirst}, {dancer}'s lesson has changed. It's now {day} at {time}, {minutes} min, in {room}.",
      sms: "{brand}: {dancer}'s lesson is now {day} at {time}, {minutes} min, {room}. Reply STOP to opt out.",
    },
    teacherCancelled: {
      subject: "Lesson off your schedule: {day} at {time}",
      body: "Hi {tfirst}, {dancer}'s lesson on {day} at {time} is no longer on your schedule.",
      sms: "{brand}: {dancer}'s lesson {day} at {time} is off your schedule. Reply STOP to opt out.",
    },
  },

  policies: {
    before: [
      "Wear fitted dancewear and put hair up. Bring jazz shoes, foot undies or half soles, and tap shoes for tap.",
      "Bring the music on a phone, cut to your competition's time limit.",
      "Arrive five minutes early to warm up; lessons start and end on time.",
      "Parents are welcome to watch the last five minutes. Please don't post choreography online before its competition premiere.",
    ],
    cancel: [
      "Requests are held for you while {teacher} confirms them, and you'll hear back {replyWithin}. If a request isn't answered in time, it expires, you're told, and the time opens up again.",
      "Cancel for free up to {cancelHours} hours before a lesson, online under Your lessons.",
      "Inside {cancelHours} hours, call or text {phone}. Late cancellations are charged half the lesson price; no-shows are charged in full.",
      "If a lesson has to move or change teacher, you'll hear from us right away and get first pick of new times.",
    ],
  },

  // Used on the legal page. These are templates: have a lawyer review them before going live.
  legal: {
    businessName: "Marisol Vega Dance LLC",
    effective: "December 1, 2026",
  },

  // Prototype only: how full the sample schedule looks.
  demo: { bookedShare: 0.42, requestShare: 0.02 },
};
