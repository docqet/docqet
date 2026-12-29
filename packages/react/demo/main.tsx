import { StrictMode, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { FeedbackButton, FeedbackProvider, useFeedback, useFeedbackPage, type FeedbackConfig } from "../src/feedback";
import { UpdatesButton, UpdatesProvider, useUpdates, type UpdatesConfig } from "../src/updates";
import "../src/feedback/styles.css";
import "../src/updates/styles.css";
import "./demo.css";

/*
 * A made-up front desk app for the hotel examples, to try giving feedback and
 * reading what's new in: each way into both, and a few of the looks and
 * choices an app has.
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
  const [page, setPage] = useState<"Check-out" | "Room calendar">("Check-out");
  const [clerk, setClerk] = useState(CLERKS[0]);
  const [look, setLook] = useState("As it comes");
  const [asks, setAsks] = useState(true);
  const [summary, setSummary] = useState(false);
  const chosen = LOOKS[look];

  return (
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
            {(["Check-out", "Room calendar"] as const).map((name) => (
              <button key={name} type="button" aria-current={page === name ? "page" : undefined} onClick={() => setPage(name)}>
                {name}
              </button>
            ))}
            <Menu clerk={clerk} />
          </nav>
          <main>{page === "Check-out" ? <CheckOut /> : <RoomCalendar />}</main>
          <aside aria-label="Try it as">
            <h2>Try it as</h2>
            <Choice label="Signed in as" value={clerk} values={CLERKS} onChange={setClerk} />
            <Choice label="Look" value={look} values={Object.keys(LOOKS)} onChange={setLook} />
            <label className="check">
              <input type="checkbox" checked={asks} onChange={(e) => setAsks(e.target.checked)} /> Ask what type it is
            </label>
            <label className="check">
              <input type="checkbox" checked={summary} onChange={(e) => setSummary(e.target.checked)} /> Ask for a summary
            </label>
            <p>Feedback goes to {__DOCQET_SERVER__}. It’s a prototype, so make up what you say.</p>
          </aside>
        </div>
      </News>
      <FeedbackButton />
    </FeedbackProvider>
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
