/*
 * Gives some made-up feedback to a Docqet server with the hotel examples on
 * it, so there's something to sort: DOCQET_SERVER, or else the one `make run`
 * starts. It says it's the demo app, with the key and site config.yaml has.
 * Each run gives it all again.
 */
const server = process.env.DOCQET_SERVER ?? "http://localhost:8080";

const CHECK_OUT = { page: "Check-out", address: "/rooms/:room/check-out", about: ["capability:check-out"] };
const BILL = { page: "Bill", address: "/bills/:bill" };
const CALENDAR = { page: "Room calendar", address: "/calendar" };

const said = [
  [CALENDAR, "clerk-31", "", "It says something went wrong, and nothing else."],
  [
    BILL,
    "clerk-31",
    "issue",
    "A guest had to walk to a cash machine because the bill won’t split. She was not happy, there were four people behind her, and I had to check out the others while her bill sat open on my screen.",
  ],
  [CHECK_OUT, "clerk-9", "praise", "So much quicker than the old system when there’s a queue."],
  [CALENDAR, "clerk-22", "idea", "A sound when a room comes free would be great."],
  [
    CALENDAR,
    "clerk-18",
    "idea",
    "Can the waitlist tell me when a room opens up? I keep going back to look, sometimes ten times in a shift, and I still miss them.\n\nOn Saturday a double came free at four and I only saw it at six. By then the family had booked somewhere else. An email would do, or something on the calendar.",
  ],
  [CHECK_OUT, "clerk-4", "idea", "Let two people pay their own share of a room."],
  [BILL, "clerk-12", "issue", "City tax was charged for both kids again."],
  [BILL, "clerk-18", "issue", "Had to cancel the whole bill to put 20 euros on a second card."],
  [CALENDAR, "clerk-7", "", "Where did the week view go?"],
  [
    CHECK_OUT,
    "clerk-4",
    "question",
    "How do I check out someone who left last night? Today’s list doesn’t have them, and when I search their name I only get the booking, which says they’re still here.\n\nI tried changing the departure date but it wants a reason and I don’t know which one to pick. The room is already being cleaned.",
  ],
  [
    CHECK_OUT,
    "clerk-12",
    "idea",
    "I can’t take half on card and half in cash. I have to make the guest pick one.\n\nIt happens most with couples, and with people travelling for work who pay the room on the company card and dinner themselves.\n\nIf I could type an amount next to each way of paying, that would do it.",
  ],
];

for (const [place, user, type, words] of said) {
  const form = new FormData();
  const metadata = [
    { name: "Version", value: "4.12.0" },
    { name: "Role", value: "Front desk" },
  ];
  form.set("feedback", JSON.stringify({ type, words, user, metadata, ...place }));
  const response = await fetch(`${server}/api/v1/products/hotel/projects/hotel-bookings/feedback?key=made-up-front-desk-key`, {
    method: "POST",
    headers: { Origin: "http://localhost:5180" },
    body: form,
  });
  if (!response.ok) {
    console.error(`${server} said ${response.status}: ${await response.text()}`);
    console.error("It needs FEATURE_FEEDBACK_ENABLED, config.yaml beside this, and the examples: make run, then make examples.");
    process.exit(1);
  }
}
console.log(`Gave ${said.length} pieces of feedback to ${server}`);
