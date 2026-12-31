import type { FeedbackConfig, FeedbackKind } from "./config";
import { cut, MAX_SHORT, type ErrorDetails } from "./details";
import type { Place } from "./provider";

/*
 * Everything that goes with what a user says. The form shows it as it is here
 * and sends it as it is here, so there's nothing it could leave out.
 */
export type Along = {
  page: string;
  address: string;
  about: string[];
  update: string;
  user: string;
  metadata: { name: string; value: string }[];
  /* Left out when it isn't going. */
  email?: string;
  canBeEmailed?: boolean;
  error?: ErrorDetails;
};

/* What the user has said about being emailed and sending an error's details. Null is what the app starts it as. */
export type Agreed = { contact: boolean | null; address: string | null; details: boolean | null };

/* How one of the two goes: the user is asked, it always goes, or it isn't offered. */
type Way = "ask" | "always" | "off";

export type Plan = {
  /* Something that broke is always an issue. */
  broke: boolean;
  type: FeedbackKind | null;
  contact: { way: Way; ticked: boolean; address: string; valid: boolean };
  details: { way: Way; ticked: boolean; of: ErrorDetails | null };
  along: Along;
};

/* The most pieces of metadata the server keeps. */
const MAX_METADATA = 20;

/* One address, with no name or anything else around it, as the server checks too. */
const PART = '[^\\s@<>()[\\]\\\\,;:".]+';
const ADDRESS = new RegExp(`^${PART}(?:\\.${PART})*@${PART}(?:\\.${PART})+$`);
export const isAddress = (text: string) => text.length <= 254 && ADDRESS.test(text);

/*
 * Works out what goes along with a piece of feedback of a type, given at
 * place, by what the app's team chose and what the user agreed to.
 * docqet:implements rule:emails-and-errors-sent-knowingly rule:what-goes-with-feedback-can-be-seen rule:only-chosen-details-kept
 * docqet:implements capability:choose-what-feedback-captures
 */
export function plan(config: FeedbackConfig, place: Place, picked: FeedbackKind | null, agreed: Agreed): Plan {
  const type = place.broke ? "issue" : picked;

  const known = config.contact?.email?.trim() ?? "";
  /* An app that always sends one but doesn't know it can only ask. */
  const always = config.contact?.send === "always";
  const emailWay: Way = !config.contact ? "off" : always && isAddress(known) ? "always" : "ask";
  const emailTicked = emailWay === "ask" && (agreed.contact ?? (!always && (config.contact?.ticked ?? false)));
  const address = emailWay === "always" ? known : (agreed.address ?? known).trim();

  const detailsWay: Way = !place.details || type !== "issue" ? "off" : (config.details?.send ?? "ask");
  const detailsTicked = detailsWay === "ask" && (agreed.details ?? config.details?.ticked ?? place.broke);

  const along: Along = {
    page: cut(place.page, MAX_SHORT),
    address: cut(place.address, MAX_SHORT),
    about: place.about,
    update: place.update,
    user: cut(config.user ?? "", MAX_SHORT),
    metadata: Object.entries(config.metadata ?? {})
      .slice(0, MAX_METADATA)
      .map(([name, value]) => ({ name: cut(name, MAX_SHORT), value: cut(String(value), MAX_SHORT) })),
  };
  if (emailWay === "always") along.email = address;
  if (emailTicked) Object.assign(along, { email: address, canBeEmailed: true });
  if (place.details && (detailsWay === "always" || detailsTicked)) along.error = place.details;

  return {
    broke: place.broke,
    type,
    contact: { way: emailWay, ticked: emailTicked, address, valid: isAddress(address) },
    details: { way: detailsWay, ticked: detailsTicked, of: detailsWay === "off" ? null : place.details },
    along,
  };
}
