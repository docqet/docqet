import type { CSSProperties, ReactNode } from "react";
import { Icon } from "./icons";

/* The four types feedback has in Docqet. Whatever an app calls its own, each counts as one of these. */
export type FeedbackKind = "issue" | "idea" | "question" | "praise";

/* A type an app offers its users. Anything left out is the default of the type it counts as. */
export type FeedbackType = {
  /* Which of the four it counts as. */
  as: FeedbackKind;
  /* One short word, under its icon. */
  name?: string;
  icon?: ReactNode;
  /* What it's for, shown on hover and once it's picked. */
  description?: string;
  /* What the text box asks once it's picked. */
  question?: string;
  /* Its colors once it's picked, or false for the theme's accent. */
  color?: { ink: string; background: string } | false;
};

export type ResolvedType = { as: FeedbackKind; name: string; icon: ReactNode; description: string; question: string; style: CSSProperties };

const DEFAULTS: Record<FeedbackKind, { name: string; description: string; question: string }> = {
  issue: { name: "Issue", description: "Something’s broken, slow or in the way", question: "What happened?" },
  idea: { name: "Idea", description: "Something to add or change", question: "What would you like to be able to do?" },
  question: { name: "Question", description: "Something’s unclear or hard to find", question: "What are you trying to do?" },
  praise: { name: "Praise", description: "Something works well", question: "What do you like?" },
};

export const DEFAULT_TYPES: FeedbackType[] = [{ as: "issue" }, { as: "idea" }, { as: "question" }, { as: "praise" }];

/* The CSS variables a picked type's colors are read from. */
const picked = (ink: string, background: string) => ({ "--fbk-picked": ink, "--fbk-picked-soft": background }) as CSSProperties;

export const resolveType = (t: FeedbackType): ResolvedType => ({
  as: t.as,
  name: t.name ?? DEFAULTS[t.as].name,
  icon: t.icon ?? <Icon name={t.as} size={20} />,
  description: t.description ?? DEFAULTS[t.as].description,
  question: t.question ?? DEFAULTS[t.as].question,
  style:
    t.color === false
      ? picked("var(--feedback-accent)", "var(--feedback-soft)")
      : t.color
        ? picked(t.color.ink, t.color.background)
        : picked(`var(--feedback-${t.as})`, `var(--feedback-${t.as}-soft)`),
});

/* The form's look, for an app to make its own. Each is a CSS variable too, as `--feedback-accent`, on `.fbk`. */
export type FeedbackTheme = Partial<
  Record<"accent" | "onAccent" | "ink" | "muted" | "line" | "edge" | "card" | "field" | "soft" | "bad" | "badSoft" | "radius" | "shadow" | "font", string>
>;

export const themeStyle = (theme: FeedbackTheme = {}) =>
  Object.fromEntries(Object.entries(theme).map(([k, v]) => [`--feedback-${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`, v])) as CSSProperties;

/* Every word the form says, for an app to reword or translate. */
export const DEFAULT_TEXT = {
  button: "Feedback",
  title: "Help us make this better",
  question: "What would you change?",
  types: "What type of feedback is it? You can skip this",
  summary: "Sum it up in a few words, if you like",
  attach: "Attach",
  attached: "Attached",
  remove: (name: string) => `Remove ${name}`,
  drop: "Drop to attach",
  dropHint: "Pictures and documents, up to 10 MB each",
  tooLarge: (name: string) => `${name} is over 10 MB, so it wasn’t attached.`,
  tooMany: "You can attach 5 at most.",
  /* When something broke. */
  brokeTitle: "Tell us what happened",
  brokeQuestion: "What were you doing when it broke?",
  /* The boxes to tick, where the app asks. */
  canEmail: "You can email me about this",
  yourEmail: "Your email address",
  badEmail: "Check the address, or untick this to send without it.",
  sendError: "Send the error’s details",
  sendTechnical: "Send technical details",
  /* What the app sends without asking. */
  alsoSend: ({ email, details }: { email?: string; details?: "error" | "technical" }) =>
    `We’ll also send ${[email && `your email address, ${email}`, details && (details === "error" ? "the error’s details" : "technical details")].filter(Boolean).join(", and ")}.`,
  /* What's sent, and the names of what's in it. */
  seeSent: "See what’s sent",
  whatsSent: "What’s sent",
  back: "Back to what you’re writing",
  along: "What you write and attach, along with:",
  nameEmail: "Your email",
  nameApp: "App",
  namePage: "Page",
  nameAddress: "Address",
  nameAbout: "About",
  nameUpdate: "Update",
  nameUser: "User",
  nameError: "Error",
  nameBrowser: "Browser",
  emailNotSent: "Not sent unless you tick the box",
  notSentUnless: (box: string) => `Not sent unless you tick “${box}”.`,
  errorDetails: "The error’s details",
  technicalDetails: "Technical details",
  stack: "Where it broke",
  messages: "The app’s last messages",
  cleaned: "We take IDs and email addresses out of these first.",
  showAll: (n: number) => `Show all ${n}`,
  showAllLines: (n: number) => `Show all ${n} lines`,
  showAllMessages: (n: number) => `Show all ${n} messages`,
  showLess: "Show less",
  send: "Send",
  sending: "Sending…",
  failed: "That didn’t send. Everything’s still here, so you can try again.",
  busy: "There’s a lot of feedback coming in. Everything’s still here, so try again in a few minutes.",
  retry: "Try again",
  sent: "Thanks, we’ve got it",
  /* With the user's address when they said they can be emailed. */
  sentMore: (app: string, email?: string) => `The people who build ${app} will read it${email ? `, and may write to ${email}` : ""}.`,
  /* Shown when the app gives an email address, which is passed in as a link. */
  email: (address: ReactNode): ReactNode => <>You can also email us at {address}.</>,
  again: "Say something else",
  close: "Close",
};
export type FeedbackText = typeof DEFAULT_TEXT;

/* Where in the app feedback is given, and what that part of the app is about. */
export type FeedbackPlace = {
  /* What the app calls it, such as "Check-out". The address by default. */
  page?: string;
  /* Its path. The browser's by default, never with its query, which can hold anything. */
  address?: string;
  /* The docs it's about, such as "capability:check-out", so what's said there is tied to them already. */
  about?: string | string[];
  /* The update it's about, by its ID, for an app that shows what's new and lets people say something about it. */
  update?: string;
};

/* How the user's email address goes with what they say. */
export type FeedbackContact = {
  /* Their address, when the app knows it. */
  email?: string;
  /* "ask" has a box to tick, and "always" sends it and says so. An app that always sends it but doesn't know it asks. "ask" by default. */
  send?: "ask" | "always";
  /* Whether the box starts ticked. It doesn't by default. */
  ticked?: boolean;
};

/* How the details of an error go with what they say, or, on an issue where nothing broke, the browser and the app's last messages. */
export type FeedbackDetails = {
  send?: "ask" | "always";
  /* Whether the box starts ticked. By default it does after something breaks, and doesn't on any other issue. */
  ticked?: boolean;
  /* Takes out anything more that shouldn't be sent, before IDs and email addresses are, from each part of them in turn. */
  clean?: (text: string) => string;
};

export type FeedbackConfig = {
  /* The Docqet server, such as "https://docqet.example.com". */
  url: string;
  /* The app's key, from the server's configuration file. It's public, since anyone using the app can read it, and all it's good for is sending feedback from the app's own sites. */
  appKey: string;
  /* The project the app is, by its ID, and the product it's in. A project in no product is one of its own. */
  project: string;
  product?: string;
  /* The app's name and logo, at the top of the form. */
  app?: string;
  logo?: ReactNode;
  /* An address users can write to as well, which the form offers beside itself. */
  email?: string;
  /* The types users are offered, or false not to ask. */
  types?: FeedbackType[] | false;
  /* Whether the form has a line to sum it up in. Off by default: the team can write one in Docqet. */
  summary?: boolean;
  /* Who's using the app, as an ID that tells them apart, and anything else worth knowing, such as the app's version. Nothing is sent unless it's given here. */
  user?: string;
  metadata?: Record<string, string>;
  /* Whether their email address, and an error's details, can go too. Neither does when it's left out, and the server's configuration has to collect it as well. */
  contact?: FeedbackContact;
  details?: FeedbackDetails;
  theme?: FeedbackTheme;
  /* Light by default. "auto" follows the device. */
  colorScheme?: "light" | "dark" | "auto";
  text?: Partial<FeedbackText>;
};
