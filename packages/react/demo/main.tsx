import { Component, StrictMode, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { FeedbackButton, FeedbackProvider, useFeedback, useFeedbackPage, type FeedbackConfig } from "../src/feedback";
import levels from "@docqet/react/stability/levels";
import { StabilityBanner, StabilityMark, StabilityProvider, type StabilityTheme } from "../src/stability";
import { UpdatesButton, UpdatesProvider, useUpdates, type UpdatesConfig } from "../src/updates";
import "../src/feedback/styles.css";
import "../src/stability/styles.css";
import "../src/updates/styles.css";
import "./demo.css";

/*
 * A made-up front desk app for the hotel examples, to try giving feedback,
 * reading what's new and seeing how stable each part is in: each way into
 * them, and a few of the looks and choices an app has. The stability levels are
 * the ones the hotel bookings example's own docs declare.
 * Everything in it is made up.
 */

declare const __DOCQET_SERVER__: string;
/* The ID of the update about splitting the bill, once updates.mjs has published it. */
declare const __SPLIT_THE_BILL__: string;

const CLERKS = ["clerk-4", "clerk-9", "clerk-12", "clerk-31"];

const LOOKS: Record<string, Pick<FeedbackConfig, "colorScheme" | "theme" | "types" | "text">> = {
  "As it comes": {},
  Dark: { colorScheme: "dark" },
  "The app’s own": {
    theme: {
      accent: "#b3246f",
      soft: "#fde6f2",
      ink: "#3b1735",
      muted: "#7a5472",
      line: "#f3dcea",
      edge: "#dfb4d0",
      field: "#fff8fc",
      radius: "18px",
      font: "Georgia, serif",
    },
    types: [
      { as: "praise", name: "Yum", description: "More of this, please", color: false },
      { as: "issue", name: "Yuck", description: "Less of this, please", color: false },
      { as: "idea", name: "I wish", description: "Something you’d love to see", color: false },
    ],
    text: { title: "Tell us anything", question: "Too much salt? Missing a timer?", send: "Send it" },
  },
};

const NEWS_LOOKS: Record<string, Pick<UpdatesConfig, "colorScheme" | "theme" | "text">> = {
  "As it comes": {},
  Dark: { colorScheme: "dark" },
  "The app’s own": {
    theme: {
      accent: "#b3246f",
      soft: "#fde6f2",
      ink: "#3b1735",
      muted: "#7a5472",
      line: "#f3dcea",
      edge: "#dfb4d0",
      ground: "#fff3f9",
      improved: "#7a5472",
      improvedSoft: "#f8eef4",
      fixed: "#7a5472",
      fixedSoft: "#f8eef4",
      radius: "18px",
      font: "Georgia, serif",
    },
    text: { title: "Fresh out of the oven", new: "Fresh", improved: "Nicer", fixed: "Sorted", updates: "Everything", releases: "Big batches" },
  },
};

/* The demo itself stays light, so its marks do too. */
const STABILITY_LOOKS: Record<string, StabilityTheme> = {
  "The app’s own": { card: "#fff8fc", ink: "#3b1735", muted: "#7a5472", line: "#f3dcea", accent: "#b3246f", radius: "18px", font: "Georgia, serif" },
};

/* Whether an email address or an error's details go too, and how the user is told. */
const WAYS: Record<string, { send: "ask" | "always" } | undefined> = {
  "Asks first": { send: "ask" },
  "Always sent": { send: "always" },
  "Never sent": undefined,
};

const PAGES = ["Check-out", "Reservations", "Rooms to clean", "Room calendar"] as const;

const Logo = () => (
  <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
    <rect width="36" height="36" rx="9" fill="#0f4c5c" />
    <path
      d="M8 24h20M10 21.5a8 8 0 0 1 16 0zM18 13.500V11M15.500 11h5"
      fill="none"
      stroke="#ffffff"
      strokeWidth="2.200"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

function App() {
  const [page, setPage] = useState<(typeof PAGES)[number]>("Check-out");
  const [clerk, setClerk] = useState(CLERKS[0]);
  const [look, setLook] = useState("As it comes");
  const [asks, setAsks] = useState(true);
  const [summary, setSummary] = useState(false);
  const [email, setEmail] = useState("Asks first");
  const [details, setDetails] = useState("Asks first");
  const chosen = LOOKS[look];

  return (
    <StabilityProvider levels={levels} theme={STABILITY_LOOKS[look]}>
      <FeedbackProvider
        url={__DOCQET_SERVER__}
        appKey="made-up-front-desk-key"
        product="hotel"
        project="hotel-bookings"
        app="Front desk"
        email="help@example.com"
        logo={<Logo />}
        user={clerk}
        metadata={{ Version: "4.12.0", Role: "Front desk" }}
        contact={WAYS[email] && { ...WAYS[email], email: `${clerk}@example.com` }}
        details={WAYS[details]}
        summary={summary}
        {...chosen}
        types={asks ? chosen.types : false}
      >
        <News look={look}>
          <div className="app">
            <nav aria-label="Front desk">
              <strong>
                <Logo />
                Front desk
                <UpdatesButton />
              </strong>
              {PAGES.map((name) => (
                <button key={name} type="button" aria-current={page === name ? "page" : undefined} onClick={() => setPage(name)}>
                  {name}
                  {name === "Rooms to clean" ? <StabilityMark of="capability:cleaning-schedule" name={name} size="short" /> : null}
                </button>
              ))}
              <Menu clerk={clerk} />
            </nav>
            <main>
              <Breakable key={page}>
                {page === "Check-out" ? <CheckOut /> : null}
                {page === "Reservations" ? <Reservations /> : null}
                {page === "Rooms to clean" ? <RoomsToClean /> : null}
                {page === "Room calendar" ? <RoomCalendar /> : null}
              </Breakable>
            </main>
            <aside aria-label="Try it as">
              <h2>Try it as</h2>
              <Choice label="Signed in as" value={clerk} values={CLERKS} onChange={setClerk} />
              <Choice label="Look" value={look} values={Object.keys(LOOKS)} onChange={setLook} />
              <Choice label="Their email" value={email} values={Object.keys(WAYS)} onChange={setEmail} />
              <Choice label="An error’s details" value={details} values={Object.keys(WAYS)} onChange={setDetails} />
              <label className="check">
                <input type="checkbox" checked={asks} onChange={(e) => setAsks(e.target.checked)} /> Ask what type it is
              </label>
              <label className="check">
                <input type="checkbox" checked={summary} onChange={(e) => setSummary(e.target.checked)} /> Ask for a summary
              </label>
              <p>Feedback goes to {__DOCQET_SERVER__}. It keeps emails and errors’ details only if its configuration collects them.</p>
            </aside>
          </div>
        </News>
        <FeedbackButton />
      </FeedbackProvider>
    </StabilityProvider>
  );
}

/* What the app shows in place of a page that broke, with a way to say what happened. */
class Breakable extends Component<{ children: ReactNode }, { error: unknown }> {
  state = { error: null };
  static getDerivedStateFromError = (error: unknown) => ({ error });
  render() {
    return this.state.error === null ? this.props.children : <Broken error={this.state.error} />;
  }
}

function Broken({ error }: { error: unknown }) {
  const { open } = useFeedback();
  return (
    <>
      <h1>This page stopped working</h1>
      <p>Going to another page usually fixes it. If it happens again, tell us what you were doing.</p>
      <div className="actions">
        <button type="button" onClick={() => open({ error })}>
          Tell us what happened
        </button>
      </div>
    </>
  );
}

/* What's new, which hands on to the feedback form when someone has something to say about it. */
function News({ look, children }: { look: string; children: ReactNode }) {
  const { open } = useFeedback();
  return (
    <UpdatesProvider
      url={__DOCQET_SERVER__}
      appKey="made-up-front-desk-key"
      product="hotel"
      project="hotel-bookings"
      app="Front desk"
      logo={<Logo />}
      onFeedback={(update) => open({ page: "What’s new", update })}
      {...NEWS_LOOKS[look]}
    >
      {children}
    </UpdatesProvider>
  );
}

/* The app's own menu, with feedback and what's new among its items. */
function Menu({ clerk }: { clerk: string }) {
  const { open } = useFeedback();
  const news = useUpdates();
  return (
    <div className="menu">
      <span>{clerk}</span>
      <button type="button" onClick={() => news.open()}>
        What’s new{news.unread ? ` (${news.unread})` : ""}
      </button>
      <button type="button" onClick={() => open()}>
        Give feedback
      </button>
    </div>
  );
}

function CheckOut() {
  useFeedbackPage({ page: "Check-out", address: "/rooms/:room/check-out", about: "capability:check-out" });
  const [broken, setBroken] = useState(false);
  if (broken) throw new TypeError("Cannot read properties of null (reading 'total'), for harlow@example.com");
  return (
    <>
      <h1>Check out room 214</h1>
      <p>Ms Harlow, 3 nights, leaving today</p>
      <table>
        <tbody>
          <Line date="14 Dec" what="Room, double" cost="€118.00" />
          <Line date="15 Dec" what="Room, double" cost="€118.00" />
          <Line date="16 Dec" what="Room, double" cost="€118.00" />
          <Line date="16 Dec" what="Dinner, two covers" cost="€54.00" />
          <Line date="" what="To pay" cost="€408.00" />
        </tbody>
      </table>
      <section className="card">
        <div>
          <h2>Split the bill</h2>
          <p>New this week. Share a stay between guests before you take payment.</p>
        </div>
        <FeedbackButton inline page="Split the bill" title="How’s splitting the bill?">
          How’s this working?
        </FeedbackButton>
        <UpdatesButton update={__SPLIT_THE_BILL__} />
      </section>
      <div className="actions">
        <button
          type="button"
          onClick={() => {
            console.warn("Couldn’t load the minibar charges for stay 4411");
            setBroken(true);
          }}
        >
          Break this page
        </button>
      </div>
    </>
  );
}

/* A page with several capabilities, each at a level of its own, so each has its own mark and the page has none. */
function Reservations() {
  useFeedbackPage({ page: "Reservations", address: "/reservations", about: "capability:room-booking" });
  const { open } = useFeedback();
  return (
    <>
      <h1>Reservations</h1>
      <p>Mr Okafor, double room, 2 to 5 January</p>
      <div className="actions">
        <button type="button" className="main">
          Book a room <StabilityMark of="capability:room-booking" size="short" colorScheme="dark" />
        </button>
        <button type="button">
          Cancel booking <StabilityMark of="capability:cancellations" size="short" />
        </button>
      </div>
      <h2>
        Groups <StabilityMark of="capability:group-bookings" />
      </h2>
      <StabilityBanner
        of="capability:group-bookings"
        title="Try it, but don’t book real groups here yet"
        action={
          <button type="button" className="plain" onClick={() => open({ page: "Groups", about: "capability:group-bookings" })}>
            Give feedback
          </button>
        }
      >
        Nothing you enter is kept. Tell us what would make this work for you.
      </StabilityBanner>
    </>
  );
}

/* A page that is one capability, so its title and its place in the navigation have the mark. */
function RoomsToClean() {
  useFeedbackPage({ page: "Rooms to clean", address: "/cleaning", about: "capability:cleaning-schedule" });
  return (
    <>
      <h1>
        Rooms to clean <StabilityMark of="capability:cleaning-schedule" name="Rooms to clean" size="extra-long" />
      </h1>
      <p>Rooms 112, 204 and 207, before two o’clock</p>
    </>
  );
}

function RoomCalendar() {
  useFeedbackPage({ page: "Room calendar", address: "/calendar" });
  return (
    <>
      <h1>Room calendar</h1>
      <p>Nothing on this page says which doc it’s about, so the team ties what’s said here themselves.</p>
    </>
  );
}

const Line = ({ date, what, cost }: { date: string; what: string; cost: string }) => (
  <tr>
    <td>{date}</td>
    <td>{what}</td>
    <td>{cost}</td>
  </tr>
);

const Choice = ({ label, value, values, onChange }: { label: ReactNode; value: string; values: string[]; onChange: (value: string) => void }) => (
  <label>
    {label}
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      {values.map((v) => (
        <option key={v}>{v}</option>
      ))}
    </select>
  </label>
);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
